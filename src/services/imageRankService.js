import {applyVoteBanAction} from './voteBanState.js';
import {InputError} from './communityStore.js';
import { resolveDuelNumbers } from './duelIdentityService.js';
import fs from 'fs/promises';
import path from 'path';
import { downloadMedia, sendReply, sendImage } from './evolutionApi.js';
import { randomUUID as uuidv4,createHash } from 'node:crypto';
import { dataDir, atomicJson } from './storage.js';
import { startFlow, getFlow, cancelFlow } from './flowService.js';

const DB_PATH = path.join(dataDir, 'imageRank.json');

export const RANDOM_LIMIT = 5;
export const REACTION_LIMIT = 3;

const mapFields = ['messageMap', 'messageReactions', 'adminUsage', 'adminUsers',
    'randomUsage', 'reactionUsage', 'diceUsage', 'rouletteUsage', 'giftUsage',
    'luckyBoxUsage', 'scratchUsage', 'treasureUsage', 'slotUsage', 'meteorUsage', 'activeDuels', 'collections', 'trades', 'duelStats'];
const emptyGroup = () => ({images: [], ...Object.fromEntries(mapFields.map(key => [key, {}]))});

// Every public database operation is serialized, including network awaits. This
// keeps a command's read/modify/write transaction in its own group and prevents
// concurrent reactions or commands from overwriting another group's state.
let imageDb = null;
let database = null;
let activeGroup = null;
let databaseWork = Promise.resolve();
const inGroup = (resolveGroup, operation) => (...args) => {
    const group = resolveGroup(...args);
    if (typeof group !== 'string' || !group) return Promise.reject(new Error('Grupo obrigatório para o jogo de cartas.'));
    const work = databaseWork.then(async () => {
        activeGroup = group;
        try { return await operation(...args); }
        finally { activeGroup = null; imageDb = null; database = null; }
    });
    databaseWork = work.catch(() => {});
    return work;
};

const loadDb = async () => {
    if (!activeGroup) throw new Error('Operação sem grupo.');
    let stored;
    try { stored = JSON.parse(await fs.readFile(DB_PATH, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    let changed = false;
    if (stored?.version === 2) {
        database = stored;
    } else {
        database = {version: 2, groups: {}, bannedUsers: stored?.bannedUsers || {}, legacy: stored || null};
        // The sender is the original registration chat. Preserve its cards and
        // historical scores there only; never duplicate a deck into other groups.
        for (const image of stored?.images || []) {
            if (!image.sender) continue; // Unattributed cards remain in legacy.
            const group = database.groups[image.sender] ||= emptyGroup();
            group.images.push({...image, reactions: image.reactions || {}});
        }
        // Old voting messages and global balances cannot be assigned to a chat.
        // They remain in legacy for recovery; new messages and balances are local.
        changed = true;
    }
    database.bannedUsers ||= {};
    if (activeGroup === '__moderation__') {
        imageDb = {bannedUsers: database.bannedUsers};
    } else {
        if (!database.groups[activeGroup]) { database.groups[activeGroup] = emptyGroup(); changed = true; }
        imageDb = database.groups[activeGroup];
        imageDb.images ||= [];
        for (const field of mapFields) imageDb[field] ||= {};
        // Bot bans remain global; game progress and balances are group-specific.
        imageDb.bannedUsers = database.bannedUsers;
    }
    if (changed) await saveDb();
    return imageDb;
};
const saveDb = async () => {
    if (!database || !activeGroup) throw new Error('Operação sem grupo.');
    database.bannedUsers = imageDb.bannedUsers;
    // Do not duplicate global moderation records in every game group.
    for (const group of Object.values(database.groups)) delete group.bannedUsers;
    await atomicJson(DB_PATH, database);
    imageDb.bannedUsers = database.bannedUsers;
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const TIMEZONE_OFFSET_HOURS = -3;

const getNowInTimezone = () => {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utc + TIMEZONE_OFFSET_HOURS * 60 * 60 * 1000);
};

const getToday = () => {
    const now = getNowInTimezone();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getTimeUntilReset = () => {
    const now = getNowInTimezone();
    const tomorrow = new Date(now);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(0, 0, 0, 0);
    const hoursUntilReset = Math.floor((tomorrow - now) / (1000 * 60 * 60));
    const minutesUntilReset = Math.floor(((tomorrow - now) % (1000 * 60 * 60)) / (1000 * 60));
    return { hoursUntilReset, minutesUntilReset };
};

const getDailyUsage = (usageMap, userNumber, today) => {
    const usage = usageMap[userNumber] || { date: today, used: false };
    if (usage.date !== today) {
        usage.date = today;
        usage.used = false;
    }
    return usage;
};

const applyUsagePrize = (userNumber, prize, today) => {
    const userRandom = imageDb.randomUsage[userNumber] || { date: today, count: 0 };
    const userReaction = imageDb.reactionUsage[userNumber] || { date: today, count: 0 };

    if (userRandom.date !== today) {
        userRandom.date = today;
        userRandom.count = 0;
    }
    if (userReaction.date !== today) {
        userReaction.date = today;
        userReaction.count = 0;
    }

    userRandom.count = clamp(userRandom.count - prize.random, 0, RANDOM_LIMIT);
    userReaction.count = clamp(userReaction.count - prize.reactions, 0, REACTION_LIMIT);

    imageDb.randomUsage[userNumber] = userRandom;
    imageDb.reactionUsage[userNumber] = userReaction;
};

const getStakeConfig = (stakeType) => {
    if (stakeType === 'random') {
        return { usageKey: 'randomUsage', max: RANDOM_LIMIT, label: '!random' };
    }
    return { usageKey: 'reactionUsage', max: REACTION_LIMIT, label: 'reações' };
};

const normalizeStakeType = (value) => {
    if (!value) return 'reaction';
    const normalized = value.toLowerCase();
    if (['reacao', 'reação', 'reacoes', 'reações', 'reaction', 'reactions'].includes(normalized)) {
        return 'reaction';
    }
    if (['random', 'rand'].includes(normalized)) {
        return 'random';
    }
    return null;
};

const ensureStakeAvailable = (userNumber, stakeType, amount, today) => {
    const { usageKey, max, label } = getStakeConfig(stakeType);
    const usageMap = imageDb[usageKey];
    const usage = usageMap[userNumber] || { date: today, count: 0 };

    if (usage.date !== today) {
        usage.date = today;
        usage.count = 0;
    }

    const remaining = max - usage.count;
    if (remaining < amount) {
        return {
            ok: false,
            message: `❌ Você precisa ter pelo menos ${amount} ${label} disponível(s) para apostar.`
        };
    }

    usageMap[userNumber] = usage;
    return { ok: true };
};

const applyStakeTransfer = (winner, loser, stakeType, amount, today) => {
    const { usageKey, max } = getStakeConfig(stakeType);
    const usageMap = imageDb[usageKey];
    const loserUsage = usageMap[loser] || { date: today, count: 0 };
    const winnerUsage = usageMap[winner] || { date: today, count: 0 };

    if (loserUsage.date !== today) {
        loserUsage.date = today;
        loserUsage.count = 0;
    }
    if (winnerUsage.date !== today) {
        winnerUsage.date = today;
        winnerUsage.count = 0;
    }

    loserUsage.count = clamp(loserUsage.count + amount, 0, max);
    winnerUsage.count = clamp(winnerUsage.count - amount, 0, max);

    usageMap[loser] = loserUsage;
    usageMap[winner] = winnerUsage;
};

const pickWeightedPrize = (prizes) => {
    const total = prizes.reduce((sum, prize) => sum + prize.weight, 0);
    const roll = Math.random() * total;
    let cumulative = 0;
    for (const prize of prizes) {
        cumulative += prize.weight;
        if (roll <= cumulative) {
            return prize;
        }
    }
    return prizes[prizes.length - 1];
};

const getPeriodInfo = () => {
    const now = getNowInTimezone();
    const currentHour = now.getUTCHours();
    let period = 'night';
    let periodName = 'Noite';
    let periodEmoji = '🌙';
    let nextPeriodStart = new Date(now);
    let nextPeriodName = '🌅 Manhã (00:00)';

    if (currentHour < 12) {
        period = 'morning';
        periodName = 'Manhã';
        periodEmoji = '🌅';
        nextPeriodStart.setUTCHours(12, 0, 0, 0);
        nextPeriodName = '☀️ Tarde (12:00)';
    } else if (currentHour < 18) {
        period = 'afternoon';
        periodName = 'Tarde';
        periodEmoji = '☀️';
        nextPeriodStart.setUTCHours(18, 0, 0, 0);
        nextPeriodName = '🌙 Noite (18:00)';
    } else {
        nextPeriodStart.setUTCDate(nextPeriodStart.getUTCDate() + 1);
        nextPeriodStart.setUTCHours(0, 0, 0, 0);
    }

    const hoursUntil = Math.floor((nextPeriodStart - now) / (1000 * 60 * 60));
    const minutesUntil = Math.floor(((nextPeriodStart - now) % (1000 * 60 * 60)) / (1000 * 60));

    return {
        now,
        period,
        periodName,
        periodEmoji,
        nextPeriodName,
        hoursUntil,
        minutesUntil
    };
};

// --- Registration Logic ---

export const startImageRegistration = (message) => startFlow('register', message, {});

const handleImageRegistrationStepImpl = async (instance, remoteJid, message, messageId) => {
    if (!getFlow('register', message)) return false;

    try {
        // Check if it's an image
        const isImage = message.message?.imageMessage;
        
        if (!isImage) {
            await sendReply(instance, remoteJid, '❌ Por favor, envie uma imagem.', messageId);
            return true;
        }

        const mediaData = await downloadMedia(instance, message);
        if (!mediaData || !mediaData.base64) {
            await sendReply(instance, remoteJid, '❌ Erro ao baixar a imagem.', messageId);
            return true;
        }

        const caption = message.message?.imageMessage?.caption || 'Sem nome';

        await loadDb();
        
        const newImage = {
            id: uuidv4(),
            base64: mediaData.base64,
            sender: remoteJid,
            name: caption,
            score: 0
        };

        imageDb.images.push(newImage);
        await saveDb();
        
        cancelFlow(message);
        await sendReply(instance, remoteJid, `✅ Imagem "${caption}" registrada com sucesso!`, messageId);
        
        return true;
    } catch (error) {
        console.error('Registration error:', error);
        cancelFlow(message);
        return false;
    }
};

// --- Random Image Logic ---

const sendRandomImageImpl = async (instance, remoteJid, userNumber) => {
    await loadDb();
    console.log('DB Loaded. Images count:', imageDb.images.length);
    console.log('🔍 RANDOM SERVICE - userNumber received:', userNumber);
    
    // Daily usage is per person in this group.
    const today = getToday();
    const userUsage = imageDb.randomUsage[userNumber] || { date: today, count: 0 };

    console.log('📊 Current usage for', userNumber, ':', userUsage);

    if (userUsage.date !== today) {
        userUsage.date = today;
        userUsage.count = 0;
    }

    if (userUsage.count >= RANDOM_LIMIT) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        
        return `🚫 Você já atingiu o limite de ${RANDOM_LIMIT} imagens aleatórias por dia.\n⏰ Resetará em ${hoursUntilReset}h ${minutesUntilReset}min`;
    }

    if (imageDb.images.length === 0) {
        return 'Nenhuma imagem cadastrada.';
    }


    // Increment usage
    userUsage.count += 1;
    imageDb.randomUsage[userNumber] = userUsage;
    console.log(`💾 Saving random usage for ${userNumber}: count=${userUsage.count}, date=${userUsage.date}`);
    await saveDb();
    console.log(`✅ Random usage saved successfully`);
    console.log('📋 All randomUsage keys:', Object.keys(imageDb.randomUsage));

    const randomIndex = Math.floor(Math.random() * imageDb.images.length);
    const image = imageDb.images[randomIndex];
    
    // Sort to find rank
    const sorted = [...imageDb.images].sort((a, b) => b.score - a.score);
    const rank = sorted.findIndex(img => img.id === image.id) + 1;

    try {
        // Send image
        // We use sendImage which calls the API. 
        // IMPORTANT: The Evolution API response usually contains the message ID (key.id).
        // We need to capture that to track reactions.
        const caption = `🎴 Raridade: ${cardRarity(image.id)} • Álbum: !album\n🏆 Rank: #${rank}\n📛 Nome: ${image.name || 'Sem nome'}\n❤️ Reações: ${image.score}\n\nReaja a esta mensagem para votar!`;
        const response = await sendImage(instance, remoteJid, image.base64, caption);
        const collection=imageDb.collections[userNumber] ||= {};
        collection[image.id]=(collection[image.id]||0)+1;
        await saveDb();
        
        // Map the sent message ID to the image ID
        // Note: Response structure depends on Evolution API version. Usually response.key.id
        console.log('📤 sendImage response:', JSON.stringify(response, null, 2));
        if (response && response.key && response.key.id) {
            console.log('✅ Mapping message ID', response.key.id, 'to image ID', image.id);
            imageDb.messageMap[response.key.id] = image.id;
            await saveDb();
        } else {
            console.log('⚠️ Response does not have key.id, cannot map message');
        }
        
    } catch (error) {
        console.error('Error sending random image:', error);
        throw error;
    }
};

const sendImageCardImpl = async (instance, remoteJid, rankPosition) => {
    await loadDb();

    if (imageDb.images.length === 0) {
        return 'Nenhuma imagem cadastrada.';
    }

    const sorted = [...imageDb.images].sort((a, b) => b.score - a.score);
    let image = null;
    let rank = null;

    if (rankPosition) {
        const requestedRank = parseInt(rankPosition, 10);
        if (Number.isNaN(requestedRank) || requestedRank < 1 || requestedRank > sorted.length) {
            return `❌ Informe uma posição válida entre 1 e ${sorted.length}.`;
        }
        image = sorted[requestedRank - 1];
        rank = requestedRank;
    } else {
        const randomIndex = Math.floor(Math.random() * sorted.length);
        image = sorted[randomIndex];
        rank = sorted.findIndex((img) => img.id === image.id) + 1;
    }

    const caption = `🖼️ *CARTA DA IMAGEM*\n🏆 Rank: #${rank}\n📛 Nome: ${image.name || 'Sem nome'}\n❤️ Reações: ${image.score}\n\n(Reações desativadas nesta visualização)`;
    await sendImage(instance, remoteJid, image.base64, caption);
    return null;
};

// --- Reaction Logic ---

const handleReactionImpl = async (reactionEvent, instance) => {
    console.log('🔍 handleReaction called with event:', JSON.stringify(reactionEvent, null, 2));
    
    // Structure from Evolution API via messages.upsert with messageType: reactionMessage
    // reactionEvent.key.participant = who reacted
    // reactionEvent.message.reaction.key.id = target message ID
    // reactionEvent.message.reaction.text = emoji (empty if removed)
    
    const targetMessageId = reactionEvent.message?.reaction?.key?.id;
    const userNumber = reactionEvent.key?.participant?.replace('@lid', '').replace('@s.whatsapp.net', '');
    const remoteJid = reactionEvent.key?.remoteJid;
    
    console.log('📌 Target Message ID:', targetMessageId);
    console.log('👤 User Number:', userNumber);
    console.log('💬 Remote JID:', remoteJid);
    
    if (!targetMessageId || !userNumber) {
        console.log('❌ Missing targetMessageId or userNumber, returning');
        return;
    }

    await loadDb();

    console.log('📋 Current messageMap:', imageDb.messageMap);
    const imageId = imageDb.messageMap[targetMessageId];
    console.log('🖼️ Found imageId:', imageId);
    
    if (!imageId) {
        console.log('❌ No image found for targetMessageId:', targetMessageId);
        return; // Not a tracked image
    }

    const image = imageDb.images.find(img => img.id === imageId);
    if (!image) {
        console.log('❌ Image not found in database for imageId:', imageId);
        return;
    }
    
    console.log('✅ Found image:', image.name, 'Current score:', image.score);

    // Evolution API sends reaction updates (add/remove).
    // If text is empty string, it's a remove.
    const reactionText = reactionEvent.message?.reaction?.text;
    const messageReactions = imageDb.messageReactions[targetMessageId] || {};
    
    if (reactionText) {
        // User is adding a reaction
        
        // Check if user already reacted to this specific message
        if (messageReactions[userNumber]) {
            console.log(`User ${userNumber} already reacted to message ${targetMessageId}`);
            return;
        }
        
        // Daily reactions are per person in this group.
        const today = getToday();
        const userReactionUsage = imageDb.reactionUsage[userNumber] || { date: today, count: 0 };
        
        if (userReactionUsage.date !== today) {
            userReactionUsage.date = today;
            userReactionUsage.count = 0;
        }
        
        if (userReactionUsage.count >= REACTION_LIMIT) {
            // Limite atingido, apenas ignora silenciosamente
            console.log(`User ${userNumber} reached reaction limit (${REACTION_LIMIT}/day)`);
            return;
        }
        
        // Increment reaction usage
        userReactionUsage.count += 1;
        imageDb.reactionUsage[userNumber] = userReactionUsage;
        
        // Add reaction
        messageReactions[userNumber] = true;
        imageDb.messageReactions[targetMessageId] = messageReactions;
        image.score += 1;
        
        console.log(`User ${userNumber} reacted to image ${imageId}. New score: ${image.score}`);
    } else {
        // Reaction removed
        if (messageReactions[userNumber]) {
            delete messageReactions[userNumber];
            if (Object.keys(messageReactions).length === 0) {
                delete imageDb.messageReactions[targetMessageId];
            } else {
                imageDb.messageReactions[targetMessageId] = messageReactions;
            }
            image.score = Math.max(0, image.score - 1);
            
            // Decrement reaction usage
            const today = getToday();
            const userReactionUsage = imageDb.reactionUsage[userNumber];
            if (userReactionUsage && userReactionUsage.date === today) {
                userReactionUsage.count = Math.max(0, userReactionUsage.count - 1);
                imageDb.reactionUsage[userNumber] = userReactionUsage;
            }
            
            console.log(`User ${userNumber} removed reaction from image ${imageId}. New score: ${image.score}`);
        }
    }
    
    await saveDb();
};

// --- Admin Challenge Logic ---

const checkAdminImpl = async (userNumber) => {
    await loadDb();
    const admin = imageDb.adminUsers[userNumber];
    if (!admin) return false;
    if (admin.until && admin.until < Date.now()) {
        delete imageDb.adminUsers[userNumber];
        await saveDb();
        return false;
    }
    return true;
};

const grantAdminForDay = (userNumber) => {
    imageDb.adminUsers[userNumber] = {
        until: Date.now() + 24 * 60 * 60 * 1000
    };
};

const playAdminChallengeImpl = async (userNumber, chosenNumber) => {
    await loadDb();

    const today = getToday();
    const { period, periodName, periodEmoji, nextPeriodName, hoursUntil, minutesUntil } = getPeriodInfo();

    const usage = imageDb.adminUsage[userNumber] || {
        date: today,
        morning: false,
        afternoon: false,
        night: false
    };

    if (usage.date !== today) {
        usage.date = today;
        usage.morning = false;
        usage.afternoon = false;
        usage.night = false;
    }

    if (usage[period]) {
        return `👑 Você já tentou ganhar o título na ${periodName} ${periodEmoji}\n\n⏰ Próximo período: ${nextPeriodName}\n🕐 Disponível em: ${hoursUntil}h ${minutesUntil}min`;
    }

    const guess = parseInt(chosenNumber, 10);
    if (Number.isNaN(guess) || guess < 1 || guess > 100) {
        return `❌ Escolha um número entre 1 e 100.\nExemplo: !adm 42\n\n${periodEmoji} Período atual: ${periodName}`;
    }

    usage[period] = true;
    imageDb.adminUsage[userNumber] = usage;

    const roll = Math.floor(Math.random() * 100) + 1;
    if (roll === guess) {
        grantAdminForDay(userNumber);
        await saveDb();
        return `👑 *PARABÉNS!* Você acertou!\n🎯 Número: ${roll}\n\n✅ Você ganhou o título de campeão por 24h! O prêmio não concede permissões administrativas.`;
    }

    await saveDb();
    return `${periodEmoji} Você escolheu: ${guess}\n🎯 Número sorteado: ${roll}\n\n😢 Não foi dessa vez! Tente no próximo período.`;
};

// --- Rank Logic ---

const getLeaderboardImpl = async () => {
    await loadDb();
    const sorted = [...imageDb.images].sort((a, b) => b.score - a.score).slice(0, 10);
    
    if (sorted.length === 0) return { text: 'Nenhuma imagem no ranking.', topImage: null };

    const medals = ['🥇', '🥈', '🥉'];
    const totalReactions = sorted.reduce((sum, img) => sum + img.score, 0);
    
    let msg = '╔═══════════════════════╗\n';
    msg += '║   🏆 *RANKING DE IMAGENS* 🏆   ║\n';
    msg += '╚═══════════════════════╝\n\n';
    
    sorted.forEach((img, index) => {
        const position = index + 1;
        const medal = medals[index] || `${position}º`;
        const percentage = totalReactions > 0 ? ((img.score / totalReactions) * 100).toFixed(1) : 0;
        const reactionCount = img.score;
        
        // Progress bar (10 chars max)
        const barLength = Math.min(Math.round((img.score / (sorted[0]?.score || 1)) * 10), 10);
        const bar = '█'.repeat(barLength) + '░'.repeat(10 - barLength);
        
        msg += `${medal} *${img.name || 'Sem nome'}*\n`;
        msg += `   ❤️ ${reactionCount} reações (${percentage}%)\n`;
        msg += `   ${bar}\n`;
        
        if (index < sorted.length - 1) msg += '\n';
    });
    
    msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `📊 Total: ${sorted.length} imagens\n`;
    msg += `💖 ${totalReactions} reações no total`;
    
    return {
        text: msg,
        topImage: sorted[0] || null
    };
};

// --- Dice Logic ---

const playDiceImpl = async (userNumber, chosenNumber) => {
    await loadDb();
    
    const today = getToday();
    const now = getNowInTimezone();
    const currentHour = now.getUTCHours();
    
    // Determine current period
    let period, periodName, periodEmoji;
    if (currentHour < 12) {
        period = 'morning';
        periodName = 'Manhã';
        periodEmoji = '🌅';
    } else if (currentHour < 18) {
        period = 'afternoon';
        periodName = 'Tarde';
        periodEmoji = '☀️';
    } else {
        period = 'night';
        periodName = 'Noite';
        periodEmoji = '🌙';
    }
    
    // Get or create user dice usage
    const userDice = imageDb.diceUsage[userNumber] || { 
        date: today, 
        morning: false, 
        afternoon: false, 
        night: false 
    };
    
    // Reset if new day
    if (userDice.date !== today) {
        userDice.date = today;
        userDice.morning = false;
        userDice.afternoon = false;
        userDice.night = false;
    }
    
    // Check if already used in this period
    if (userDice[period]) {
        // Calculate when next period starts
        let nextPeriodStart, nextPeriodName;
        if (period === 'morning') {
            nextPeriodStart = new Date(now);
            nextPeriodStart.setUTCHours(12, 0, 0, 0);
            nextPeriodName = '☀️ Tarde (12:00)';
        } else if (period === 'afternoon') {
            nextPeriodStart = new Date(now);
            nextPeriodStart.setUTCHours(18, 0, 0, 0);
            nextPeriodName = '🌙 Noite (18:00)';
        } else {
            // Night - next is tomorrow morning
            nextPeriodStart = new Date(now);
            nextPeriodStart.setUTCDate(nextPeriodStart.getUTCDate() + 1);
            nextPeriodStart.setUTCHours(0, 0, 0, 0);
            nextPeriodName = '🌅 Manhã (00:00)';
        }
        
        const hoursUntil = Math.floor((nextPeriodStart - now) / (1000 * 60 * 60));
        const minutesUntil = Math.floor(((nextPeriodStart - now) % (1000 * 60 * 60)) / (1000 * 60));
        
        return `🎲 Você já usou seu dado da ${periodName} ${periodEmoji}\n\n⏰ Próximo período: ${nextPeriodName}\n🕐 Disponível em: ${hoursUntil}h ${minutesUntil}min`;
    }
    
    // Validate chosen number
    const choice = parseInt(chosenNumber);
    if (isNaN(choice) || choice < 1 || choice > 6) {
        return `❌ Escolha um número entre 1 e 6.\nExemplo: !dice 3\n\n${periodEmoji} Período atual: ${periodName}`;
    }
    
    // Roll the dice
    const rolled = Math.floor(Math.random() * 6) + 1;
    
    // Mark period as used
    userDice[period] = true;
    imageDb.diceUsage[userNumber] = userDice;
    
    if (rolled === choice) {
        // Winner! Reset limits
        imageDb.randomUsage[userNumber] = { date: today, count: 0 };
        imageDb.reactionUsage[userNumber] = { date: today, count: 0 };
        await saveDb();
        
        return `${periodEmoji} *${periodName.toUpperCase()}*\n\n🎲 Você escolheu: ${choice}\n🎯 Resultado: ${rolled}\n\n🎉 *PARABÉNS!* Você acertou!\n✨ Seus limites foram resetados!`;
    } else {
        // Lost
        await saveDb();
        
        return `${periodEmoji} *${periodName.toUpperCase()}*\n\n🎲 Você escolheu: ${choice}\n🎯 Resultado: ${rolled}\n\n😢 Que pena! Você errou.\n🔄 Tente no próximo período!`;
    }
};

// --- Roulette Logic ---

const playRouletteImpl = async (userNumber) => {
    await loadDb();
    
    const today = getToday();
    const now = getNowInTimezone();
    const currentHour = now.getUTCHours();
    
    // Determine current period
    let period, periodName, periodEmoji;
    if (currentHour < 12) {
        period = 'morning';
        periodName = 'Manhã';
        periodEmoji = '🌅';
    } else if (currentHour < 18) {
        period = 'afternoon';
        periodName = 'Tarde';
        periodEmoji = '☀️';
    } else {
        period = 'night';
        periodName = 'Noite';
        periodEmoji = '🌙';
    }
    
    // Get or create user roulette usage
    const userRoulette = imageDb.rouletteUsage[userNumber] || { 
        date: today, 
        morning: false, 
        afternoon: false, 
        night: false 
    };
    
    // Reset if new day
    if (userRoulette.date !== today) {
        userRoulette.date = today;
        userRoulette.morning = false;
        userRoulette.afternoon = false;
        userRoulette.night = false;
    }
    
    // Check if already used in this period
    if (userRoulette[period]) {
        let nextPeriodStart, nextPeriodName;
        if (period === 'morning') {
            nextPeriodStart = new Date(now);
            nextPeriodStart.setUTCHours(12, 0, 0, 0);
            nextPeriodName = '☀️ Tarde (12:00)';
        } else if (period === 'afternoon') {
            nextPeriodStart = new Date(now);
            nextPeriodStart.setUTCHours(18, 0, 0, 0);
            nextPeriodName = '🌙 Noite (18:00)';
        } else {
            nextPeriodStart = new Date(now);
            nextPeriodStart.setUTCDate(nextPeriodStart.getUTCDate() + 1);
            nextPeriodStart.setUTCHours(0, 0, 0, 0);
            nextPeriodName = '🌅 Manhã (00:00)';
        }
        
        const hoursUntil = Math.floor((nextPeriodStart - now) / (1000 * 60 * 60));
        const minutesUntil = Math.floor(((nextPeriodStart - now) % (1000 * 60 * 60)) / (1000 * 60));
        
        return `🎰 Você já usou sua roleta da ${periodName} ${periodEmoji}\n\n⏰ Próximo período: ${nextPeriodName}\n🕐 Disponível em: ${hoursUntil}h ${minutesUntil}min`;
    }
    
    // Mark period as used
    userRoulette[period] = true;
    imageDb.rouletteUsage[userNumber] = userRoulette;
    
    // Roulette prizes (45% perde, 25% nada, 30% ganha)
    const prizes = [
        { emoji: '💀', name: 'PERDEU', random: -2, reactions: -1, weight: 25 },
        { emoji: '😵', name: 'AZAR', random: -1, reactions: -1, weight: 20 },
        { emoji: '😐', name: 'Quase', random: 0, reactions: 0, weight: 25 },
        { emoji: '🍀', name: 'Sorte Média', random: 1, reactions: 1, weight: 15 },
        { emoji: '🎉', name: 'GRANDE PRÊMIO', random: 3, reactions: 2, weight: 10 },
        { emoji: '💎', name: 'JACKPOT', random: 5, reactions: 3, weight: 5 }
    ];
    
    const selectedPrize = pickWeightedPrize(prizes);
    
    // Apply prize
    applyUsagePrize(userNumber, selectedPrize, today);
    await saveDb();
    
    let msg = `${periodEmoji} *${periodName.toUpperCase()}*\n\n`;
    msg += `🎰 *ROLETA DA SORTE* 🎰\n\n`;
    msg += `${selectedPrize.emoji} *${selectedPrize.name}* ${selectedPrize.emoji}\n\n`;
    
    if (selectedPrize.random > 0) msg += `🎲 +${selectedPrize.random} !random\n`;
    else if (selectedPrize.random < 0) msg += `🎲 ${selectedPrize.random} !random\n`;
    
    if (selectedPrize.reactions > 0) msg += `❤️ +${selectedPrize.reactions} reações\n`;
    else if (selectedPrize.reactions < 0) msg += `❤️ ${selectedPrize.reactions} reações\n`;
    
    if (selectedPrize.random === 0 && selectedPrize.reactions === 0) {
        msg += `😐 Nada aconteceu...`;
    }
    
    return msg;
};

// --- Giveaways Logic ---

const formatPrizeLines = (prize) => {
    const lines = [];
    if (prize.random > 0) lines.push(`🎲 +${prize.random} !random`);
    else if (prize.random < 0) lines.push(`🎲 ${prize.random} !random`);

    if (prize.reactions > 0) lines.push(`❤️ +${prize.reactions} reações`);
    else if (prize.reactions < 0) lines.push(`❤️ ${prize.reactions} reações`);

    if (lines.length === 0) lines.push('😐 Nada aconteceu...');
    return lines.join('\n');
};

const playLuckyBoxImpl = async (userNumber) => {
    await loadDb();
    const today = getToday();
    const usage = getDailyUsage(imageDb.luckyBoxUsage, userNumber, today);

    if (usage.used) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        return `🎁 Você já abriu sua *Caixa Misteriosa* hoje!\n⏰ Disponível em: ${hoursUntilReset}h ${minutesUntilReset}min`;
    }

    const prizes = [
        { emoji: '💀', name: 'Caixa Quebrada', random: -2, reactions: -1, weight: 25 },
        { emoji: '💤', name: 'Sono', random: -1, reactions: 0, weight: 20 },
        { emoji: '😐', name: 'Vazio', random: 0, reactions: 0, weight: 25 },
        { emoji: '🍀', name: 'Sorte', random: 1, reactions: 1, weight: 15 },
        { emoji: '🎉', name: 'Boa Caixa', random: 2, reactions: 1, weight: 10 },
        { emoji: '💎', name: 'Super Caixa', random: 3, reactions: 2, weight: 5 }
    ];
    const selectedPrize = pickWeightedPrize(prizes);

    usage.used = true;
    imageDb.luckyBoxUsage[userNumber] = usage;
    applyUsagePrize(userNumber, selectedPrize, today);
    await saveDb();

    let msg = `🎁 *CAIXA MISTERIOSA*\n\n`;
    msg += `${selectedPrize.emoji} *${selectedPrize.name}* ${selectedPrize.emoji}\n\n`;
    msg += formatPrizeLines(selectedPrize);
    return msg;
};

const playScratchCardImpl = async (userNumber) => {
    await loadDb();
    const today = getToday();
    const usage = getDailyUsage(imageDb.scratchUsage, userNumber, today);

    if (usage.used) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        return `🧾 Você já usou sua *Raspadinha* hoje!\n⏰ Disponível em: ${hoursUntilReset}h ${minutesUntilReset}min`;
    }

    const prizes = [
        { emoji: '🪦', name: 'Azar', random: -2, reactions: -1, weight: 25 },
        { emoji: '💔', name: 'Raspadinha Roubada', random: -1, reactions: -1, weight: 20 },
        { emoji: '😐', name: 'Nada', random: 0, reactions: 0, weight: 25 },
        { emoji: '🍀', name: 'Raspadinha OK', random: 1, reactions: 0, weight: 15 },
        { emoji: '🎊', name: 'Raspadinha Boa', random: 2, reactions: 1, weight: 10 },
        { emoji: '🌟', name: 'Raspadinha Dourada', random: 4, reactions: 2, weight: 5 }
    ];
    const selectedPrize = pickWeightedPrize(prizes);

    usage.used = true;
    imageDb.scratchUsage[userNumber] = usage;
    applyUsagePrize(userNumber, selectedPrize, today);
    await saveDb();

    let msg = `🧾 *RASPADINHA DA SORTE*\n\n`;
    msg += `${selectedPrize.emoji} *${selectedPrize.name}* ${selectedPrize.emoji}\n\n`;
    msg += formatPrizeLines(selectedPrize);
    return msg;
};

const playTreasureChestImpl = async (userNumber) => {
    await loadDb();
    const today = getToday();
    const usage = getDailyUsage(imageDb.treasureUsage, userNumber, today);

    if (usage.used) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        return `🧰 Você já abriu seu *Baú do Tesouro* hoje!\n⏰ Disponível em: ${hoursUntilReset}h ${minutesUntilReset}min`;
    }

    const prizes = [
        { emoji: '🪤', name: 'Armadilha', random: -2, reactions: -1, weight: 25 },
        { emoji: '🕳️', name: 'Baú Falso', random: -1, reactions: -1, weight: 20 },
        { emoji: '🪵', name: 'Baú Vazio', random: 0, reactions: 0, weight: 25 },
        { emoji: '💵', name: 'Tesouro Comum', random: 2, reactions: 1, weight: 15 },
        { emoji: '💰', name: 'Tesouro Raro', random: 3, reactions: 2, weight: 10 },
        { emoji: '👑', name: 'Tesouro Lendário', random: 5, reactions: 3, weight: 5 }
    ];
    const selectedPrize = pickWeightedPrize(prizes);

    usage.used = true;
    imageDb.treasureUsage[userNumber] = usage;
    applyUsagePrize(userNumber, selectedPrize, today);
    await saveDb();

    let msg = `🧰 *BAÚ DO TESOURO*\n\n`;
    msg += `${selectedPrize.emoji} *${selectedPrize.name}* ${selectedPrize.emoji}\n\n`;
    msg += formatPrizeLines(selectedPrize);
    return msg;
};

const playSlotMachineImpl = async (userNumber) => {
    await loadDb();
    const today = getToday();
    const usage = getDailyUsage(imageDb.slotUsage, userNumber, today);

    if (usage.used) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        return `🎰 Você já girou o *Slot* hoje!\n⏰ Disponível em: ${hoursUntilReset}h ${minutesUntilReset}min`;
    }

    const symbols = ['🍒', '🍋', '⭐', '💎', '7️⃣', '🍀'];
    const rollSymbol = () => symbols[Math.floor(Math.random() * symbols.length)];
    const prizes = [
        { emoji: '💥', name: 'TRIPLO!', random: 3, reactions: 2, weight: 5, slotType: 'triple' },
        { emoji: '✨', name: 'Dupla!', random: 1, reactions: 1, weight: 25, slotType: 'double' },
        { emoji: '😐', name: 'Sem prêmio', random: 0, reactions: 0, weight: 25, slotType: 'none' },
        { emoji: '💀', name: 'Má sorte', random: -1, reactions: -1, weight: 20, slotType: 'none' },
        { emoji: '🪦', name: 'Quebrou!', random: -2, reactions: -1, weight: 25, slotType: 'none' }
    ];
    const prize = pickWeightedPrize(prizes);

    let slots = [rollSymbol(), rollSymbol(), rollSymbol()];
    if (prize.slotType === 'triple') {
        const symbol = rollSymbol();
        slots = [symbol, symbol, symbol];
    } else if (prize.slotType === 'double') {
        const symbol = rollSymbol();
        let third = rollSymbol();
        while (third === symbol) {
            third = rollSymbol();
        }
        const positions = [symbol, symbol, third];
        slots = positions.sort(() => Math.random() - 0.5);
    }

    usage.used = true;
    imageDb.slotUsage[userNumber] = usage;
    applyUsagePrize(userNumber, prize, today);
    await saveDb();

    let msg = `🎰 *SLOT DA SORTE*\n\n`;
    msg += `${slots.join(' | ')}\n\n`;
    msg += `${prize.emoji} *${prize.name}* ${prize.emoji}\n\n`;
    msg += formatPrizeLines(prize);
    return msg;
};

const playMeteorStormImpl = async (userNumber) => {
    await loadDb();
    const today = getToday();
    const usage = getDailyUsage(imageDb.meteorUsage, userNumber, today);

    if (usage.used) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        return `☄️ Você já encarou a *Chuva de Meteoros* hoje!\n⏰ Disponível em: ${hoursUntilReset}h ${minutesUntilReset}min`;
    }

    const prizes = [
        { emoji: '💥', name: 'Impacto', random: -2, reactions: -1, weight: 25 },
        { emoji: '🌑', name: 'Céu Escuro', random: -1, reactions: -1, weight: 20 },
        { emoji: '😐', name: 'Céu Nublado', random: 0, reactions: 0, weight: 25 },
        { emoji: '✨', name: 'Fragmentos', random: 2, reactions: 1, weight: 15 },
        { emoji: '🌠', name: 'Supernova', random: 4, reactions: 2, weight: 10 },
        { emoji: '🚀', name: 'Explosão Cósmica', random: 5, reactions: 3, weight: 5 }
    ];
    const selectedPrize = pickWeightedPrize(prizes);

    usage.used = true;
    imageDb.meteorUsage[userNumber] = usage;
    applyUsagePrize(userNumber, selectedPrize, today);
    await saveDb();

    let msg = `☄️ *CHUVA DE METEOROS*\n\n`;
    msg += `${selectedPrize.emoji} *${selectedPrize.name}* ${selectedPrize.emoji}\n\n`;
    msg += formatPrizeLines(selectedPrize);
    return msg;
};

// --- Duel Logic ---

const duelConfigs = {
    coin: {
        name: 'Cara ou Coroa',
        requiresAccepterChoice: false,
        validateChoice: (choice) => ['cara', 'coroa'].includes(choice),
        resolve: (duel) => {
            const result = Math.random() < 0.5 ? 'cara' : 'coroa';
            const challengerWon = result === duel.challengerChoice;
            return {
                winner: challengerWon ? duel.challenger : duel.challenged,
                loser: challengerWon ? duel.challenged : duel.challenger,
                summary: `🪙 Resultado: ${result}`,
                extra: { result, challengerWon }
            };
        }
    },
    parimpar: {
        name: 'Par ou Ímpar',
        requiresAccepterChoice: true,
        validateChoice: (choice) => ['par', 'impar'].includes(choice),
        resolve: (duel) => {
            const roll = Math.floor(Math.random() * 6) + 1;
            const parity = roll % 2 === 0 ? 'par' : 'impar';
            const challengerWon = parity === duel.challengerChoice;
            return {
                winner: challengerWon ? duel.challenger : duel.challenged,
                loser: challengerWon ? duel.challenged : duel.challenger,
                summary: `🎲 Número: ${roll} (${parity})`,
                extra: { roll, parity, challengerWon }
            };
        }
    },
    dice: {
        name: 'Duelo do Dado',
        requiresAccepterChoice: true,
        validateChoice: (choice) => {
            const num = parseInt(choice, 10);
            return !Number.isNaN(num) && num >= 1 && num <= 6;
        },
        resolve: (duel, accepterChoice) => {
            const roll = Math.floor(Math.random() * 6) + 1;
            const challengerPick = parseInt(duel.challengerChoice, 10);
            const accepterPick = parseInt(accepterChoice, 10);

            if (roll === challengerPick) {
                return {
                    winner: duel.challenger,
                    loser: duel.challenged,
                    summary: `🎲 Número: ${roll} (acertou o desafiante)`
                };
            }
            if (roll === accepterPick) {
                return {
                    winner: duel.challenged,
                    loser: duel.challenger,
                    summary: `🎲 Número: ${roll} (acertou o desafiado)`
                };
            }
            return {
                winner: null,
                loser: null,
                summary: `🎲 Número: ${roll} (ninguém acertou)`
            };
        }
    },
    jokenpo: {
        name: 'Jokenpô',
        requiresAccepterChoice: true,
        validateChoice: (choice) => ['pedra', 'papel', 'tesoura'].includes(choice),
        resolve: (duel, accepterChoice) => {
            const challenger = duel.challengerChoice;
            const accepter = accepterChoice;
            if (challenger === accepter) {
                return {
                    winner: null,
                    loser: null,
                    summary: `✊ ${challenger} vs ${accepter} (empate)`
                };
            }
            const winsAgainst = {
                pedra: 'tesoura',
                papel: 'pedra',
                tesoura: 'papel'
            };
            const challengerWon = winsAgainst[challenger] === accepter;
            return {
                winner: challengerWon ? duel.challenger : duel.challenged,
                loser: challengerWon ? duel.challenged : duel.challenger,
                summary: `✊ ${challenger} vs ${accepter}`,
                extra: { challengerWon }
            };
        }
    }
};

const startDuelImpl = async (
    remoteJid,
    challengerNumber,
    challengedNumber,
    challengerChoice,
    stakeTypeInput,
    stakeAmountInput,
    duelType = 'coin'
) => {
    await loadDb();

    try {
        [challengerNumber, challengedNumber] = await resolveDuelNumbers(remoteJid, challengerNumber, challengedNumber);
    } catch {
        return '❌ Não consegui conferir os participantes do grupo. Tente iniciar o duelo novamente.';
    }

    if (imageDb.bannedUsers[challengerNumber]) {
        return '🚫 Você está banido e não pode duelar.';
    }

    if (imageDb.bannedUsers[challengedNumber]) {
        return '🚫 Este usuário está banido.';
    }

    if (challengerNumber === challengedNumber) {
        return '❌ Você não pode duelar consigo mesmo!';
    }

    if (imageDb.activeDuels[remoteJid]) {
        return '⚔️ Já existe um duelo ativo neste grupo! Aguarde ele terminar.';
    }

    const config = duelConfigs[duelType];
    if (!config) {
        return '❌ Tipo de duelo inválido.';
    }

    if (!config.validateChoice(challengerChoice)) {
        return `❌ Escolha inválida para ${config.name}.`;
    }

    const stakeType = normalizeStakeType(stakeTypeInput);
    if (!stakeType) {
        return '❌ Tipo de aposta inválido. Use "reacao" ou "random".';
    }

    const stakeAmount = parseInt(stakeAmountInput, 10) || 1;
    if (stakeAmount <= 0) {
        return '❌ A quantidade apostada deve ser maior que zero.';
    }

    const { max, label } = getStakeConfig(stakeType);
    if (stakeAmount > max) {
        return `❌ Aposta máxima para ${label} é ${max}.`;
    }

    const today = getToday();
    const challengerCheck = ensureStakeAvailable(challengerNumber, stakeType, stakeAmount, today);
    if (!challengerCheck.ok) {
        return challengerCheck.message;
    }
    const challengedCheck = ensureStakeAvailable(challengedNumber, stakeType, stakeAmount, today);
    if (!challengedCheck.ok) {
        return `❌ O desafiado não tem ${label} suficiente para apostar.`;
    }

    imageDb.activeDuels[remoteJid] = {
        type: duelType,
        challenger: challengerNumber,
        challenged: challengedNumber,
        challengerChoice,
        stakeType,
        stakeAmount
    };
    await saveDb();

    return null;
};

const acceptDuelImpl = async (remoteJid, accepterNumber, accepterChoice, expectedType) => {
    await loadDb();

    const duel = imageDb.activeDuels[remoteJid];
    if (!duel) {
        return '❌ Não há duelo ativo neste grupo.';
    }

    if (expectedType && duel.type !== expectedType) {
        return '❌ Este duelo é de outro jogo. Aceite usando o comando que iniciou o desafio.';
    }
    let challenger, challenged;
    try {
        [challenger, challenged, accepterNumber] = await resolveDuelNumbers(
            remoteJid, duel.challenger, duel.challenged, accepterNumber
        );
    } catch {
        return '❌ Não consegui conferir os participantes do grupo. Tente aceitar novamente.';
    }
    // Also handles challenges saved before the phone/LID correction.
    if (challenged !== accepterNumber) return '❌ Este duelo não é para você!';
    duel.challenger = challenger;
    duel.challenged = challenged;


    const config = duelConfigs[duel.type];
    if (!config) {
        delete imageDb.activeDuels[remoteJid];
        await saveDb();
        return '❌ Duelo inválido.';
    }

    if (config.requiresAccepterChoice && !accepterChoice) {
        return `❌ Você precisa escolher sua opção para ${config.name}.`;
    }

    if (config.requiresAccepterChoice && !config.validateChoice(accepterChoice)) {
        return `❌ Escolha inválida para ${config.name}.`;
    }

    if (duel.type === 'parimpar' && accepterChoice === duel.challengerChoice) {
        return '❌ Escolha a opção oposta ao desafiante.';
    }

    if (duel.type === 'dice' && accepterChoice === duel.challengerChoice) {
        return '❌ Escolha um número diferente do desafiante.';
    }

    const today = getToday();
    const challengerCheck = ensureStakeAvailable(duel.challenger, duel.stakeType, duel.stakeAmount, today);
    if (!challengerCheck.ok) {
        delete imageDb.activeDuels[remoteJid];
        await saveDb();
        return '❌ O desafiante não tem mais saldo para apostar.';
    }
    const challengedCheck = ensureStakeAvailable(duel.challenged, duel.stakeType, duel.stakeAmount, today);
    if (!challengedCheck.ok) {
        delete imageDb.activeDuels[remoteJid];
        await saveDb();
        return '❌ Você não tem saldo suficiente para aceitar este duelo.';
    }

    const result = config.resolve(duel, accepterChoice);
    if (result.winner && result.loser) {
        applyStakeTransfer(result.winner, result.loser, duel.stakeType, duel.stakeAmount, today);
    }

    for(const number of [duel.challenger,duel.challenged]){
        const stats=imageDb.duelStats[number] ||= {played:0,wins:0,losses:0,draws:0};stats.played++;
        if(!result.winner)stats.draws++;else if(result.winner===number)stats.wins++;else stats.losses++;
    }
    delete imageDb.activeDuels[remoteJid];
    await saveDb();

    return {
        duel,
        result,
        accepterChoice
    };
};

// --- Gift Logic ---

const giftToUserImpl = async (giverNumber, receiverNumber) => {
    await loadDb();
    
    const today = getToday();
    
    // Check if giver is banned
    if (imageDb.bannedUsers[giverNumber]) {
        return '🚫 Você está banido e não pode enviar presentes.';
    }
    
    // Check if receiver is banned
    if (imageDb.bannedUsers[receiverNumber]) {
        return '🚫 Este usuário está banido.';
    }
    
    // Can't gift yourself
    if (giverNumber === receiverNumber) {
        return '❌ Você não pode presentear a si mesmo!';
    }
    
    // Check if already gifted today
    const giftUsage = imageDb.giftUsage[giverNumber] || { date: today, used: false };
    
    if (giftUsage.date !== today) {
        giftUsage.date = today;
        giftUsage.used = false;
    }
    
    if (giftUsage.used) {
        const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
        return `🎁 Você já enviou um presente hoje!\n⏰ Disponível em: ${hoursUntilReset}h ${minutesUntilReset}min`;
    }
    
    // Transfer 1 random use from giver to receiver
    const giverRandom = imageDb.randomUsage[giverNumber] || { date: today, count: 0 };
    const receiverRandom = imageDb.randomUsage[receiverNumber] || { date: today, count: 0 };
    
    if (giverRandom.date !== today) {
        giverRandom.date = today;
        giverRandom.count = 0;
    }
    if (receiverRandom.date !== today) {
        receiverRandom.date = today;
        receiverRandom.count = 0;
    }
    
    // Check if giver has randoms to give
    if (giverRandom.count >= RANDOM_LIMIT) {
        return '❌ Você não tem !random disponíveis para presentear!';
    }
    
    giverRandom.count = Math.min(RANDOM_LIMIT, giverRandom.count + 1);
    receiverRandom.count = Math.max(0, receiverRandom.count - 1);
    
    imageDb.randomUsage[giverNumber] = giverRandom;
    imageDb.randomUsage[receiverNumber] = receiverRandom;
    
    giftUsage.used = true;
    imageDb.giftUsage[giverNumber] = giftUsage;
    
    await saveDb();
    
    return null; // Success
};

// Decisão, quatro votos e banimento são uma única gravação atômica.
export const voteBanStore=inGroup(()=>'__moderation__',async(action,payload={},now=Date.now())=>{
    await loadDb();
    const {value,changed}=applyVoteBanAction(database,action,payload,now);
    if(changed)await saveDb();
    return structuredClone(value);
});

// --- Ban Logic ---

const banUserImpl = async (userNumber, reason, duration, aliases = []) => {
    await loadDb();
    
    if(duration!=='permanent'&&(!Number.isInteger(duration)||duration<1||duration>87600))throw new InputError('Duração inválida: use de 1 a 87600 horas ou perm.');
    const ids=[...new Set([userNumber,...aliases].map(value=>String(value).split('@')[0].split(':')[0]))];
    for(const [key,ban]of Object.entries(imageDb.bannedUsers))if(ids.some(id=>key===id||ban.aliases?.includes(id)))delete imageDb.bannedUsers[key];
    const until = duration === 'permanent' ? null : Date.now() + (duration * 60 * 60 * 1000);
    
    imageDb.bannedUsers[userNumber] = {
        reason: String(reason || 'Sem motivo especificado').slice(0,300),
        aliases: ids,
        until: until
    };
    
    await saveDb();
    
    if (duration === 'permanent') {
        return `🔨 Usuário banido permanentemente!\nMotivo: ${reason || 'Sem motivo especificado'}`;
    } else {
        return `🔨 Usuário banido por ${duration}h!\nMotivo: ${reason || 'Sem motivo especificado'}`;
    }
};

// Contagem e ban são persistidos juntos, na mesma operação serializada/atômica.
export const QUIZ_VOTE_CHANGE_LIMIT=4;
export const QUIZ_VOTE_BAN_MS=5*60*1000;
const recordQuizPollVoteImpl=async({group,pollId,phone,aliases=[],letter,eventId,now=Date.now()})=>{
    if(!group?.endsWith('@g.us')||!pollId||!/^\d+$/.test(phone)||!/^([A-D])$/.test(letter)||!eventId||!Number.isFinite(now))return null;
    await loadDb();
    const ids=[...new Set([phone,...aliases].map(v=>String(v).split('@')[0].split(':')[0]))];
    const active=Object.entries(imageDb.bannedUsers).find(([key,ban])=>ids.some(id=>id===key||ban.aliases?.includes(id))&&(!ban.until||ban.until>now));
    if(active)return active[1]; // Não substitui nem prolonga outro ban existente.
    const tracking=database.quizPollVotes ||= {};
    for(const [id,record] of Object.entries(tracking))if(record.updatedAt<now-86400000)delete tracking[id];
    if(tracking[group]?.pollId!==pollId)tracking[group]={pollId,updatedAt:now,actors:{}};
    const record=tracking[group];record.updatedAt=now;
    const actor=record.actors[phone] ||= {letter,changes:0,eventIds:[]};
    if(actor.eventIds.includes(eventId))return null;
    actor.eventIds=[...actor.eventIds,eventId].slice(-64);
    if(actor.letter!==letter){actor.changes++;actor.letter=letter;}
    let ban=null;
    if(actor.changes>=QUIZ_VOTE_CHANGE_LIMIT){
        ban={reason:'Trocas excessivas de voto na mesma enquete (4 alterações; bloqueio de 5 minutos).',aliases:ids,until:now+QUIZ_VOTE_BAN_MS};
        for(const [key,old] of Object.entries(imageDb.bannedUsers))if(ids.some(id=>key===id||old.aliases?.includes(id)))delete imageDb.bannedUsers[key];
        imageDb.bannedUsers[phone]=ban;
    }
    await saveDb();return ban;
};
export const recordQuizPollVote=inGroup(()=>'__moderation__',recordQuizPollVoteImpl);

export const COMMAND_BURST_LIMIT=4;
export const COMMAND_BURST_WINDOW_MS=10000;
const recordCommandAttemptImpl=async({group,phone,aliases=[],eventId,now=Date.now()})=>{
    if(!group?.endsWith('@g.us')||!/^\d+$/.test(phone)||!eventId||!Number.isFinite(now))return null;
    await loadDb();
    const ids=[...new Set([phone,...aliases].map(v=>String(v).split('@')[0].split(':')[0]))];
    const active=Object.entries(imageDb.bannedUsers).find(([key,ban])=>ids.some(id=>id===key||ban.aliases?.includes(id))&&(!ban.until||ban.until>now));
    if(active)return active[1];
    const tracking=database.commandBursts ||= {};
    for(const [key,row]of Object.entries(tracking))if(row.at<now-60000)delete tracking[key];
    const key=group+':'+phone;
    const row=tracking[key] ||= {at:now,events:[]};
    if(row.events.some(e=>e.id===eventId))return null;
    row.events=row.events.filter(e=>e.at>now-COMMAND_BURST_WINDOW_MS);
    row.events.push({id:eventId,at:now});row.at=now;
    let ban=null;
    if(row.events.length>=COMMAND_BURST_LIMIT){
        ban={reason:'Spam de comandos (4 tentativas em 10 segundos; bloqueio de 5 minutos).',aliases:ids,until:now+QUIZ_VOTE_BAN_MS};
        imageDb.bannedUsers[phone]=ban;
    }
    await saveDb();return ban;
};
export const recordCommandAttempt=inGroup(()=>'__moderation__',recordCommandAttemptImpl);

const banKeys=values=>new Set((Array.isArray(values)?values:[values]).filter(Boolean).map(v=>String(v).split('@')[0].split(':')[0]));
const matchingBan=(ids,key,ban)=>ids.has(key)||ban.aliases?.some(id=>ids.has(id));
const unbanUserImpl = async (userNumber, aliases = []) => {
    await loadDb();const ids=banKeys([userNumber,...aliases]);let removed=0;
    for(const [key,ban]of Object.entries(imageDb.bannedUsers))if(matchingBan(ids,key,ban)){delete imageDb.bannedUsers[key];removed++;}
    if(!removed)return '❌ Este usuário não está banido.';await saveDb();return '✅ Usuário desbanido em todos os grupos do bot.';
};
const checkBanImpl = async (userNumber) => {
    await loadDb();const ids=banKeys(userNumber);let active=null,expired=false;
    for(const [key,ban]of Object.entries(imageDb.bannedUsers))if(matchingBan(ids,key,ban)){
        if(ban.until&&ban.until<=Date.now()){delete imageDb.bannedUsers[key];expired=true;}else active=ban;
    }
    if(expired)await saveDb();return active;
};
const hasLegacyBansImpl=async()=>{
    await loadDb();return Object.values(imageDb.bannedUsers).some(b=>(b.aliases?.length||0)<2&&(!b.until||b.until>Date.now()));
};
export const hasLegacyBans=inGroup(()=>'__moderation__',hasLegacyBansImpl);

const rememberBanIdentityImpl=async(phone,aliases)=>{
    await loadDb();const ids=banKeys([phone,...aliases]);
    for(const [key,ban]of Object.entries(imageDb.bannedUsers))if(matchingBan(ids,key,ban)){
        delete imageDb.bannedUsers[key];imageDb.bannedUsers[phone]={...ban,aliases:[...new Set([...ids,...(ban.aliases||[])])]};await saveDb();return;
    }
};
export const rememberBanIdentity=inGroup(()=>'__moderation__',rememberBanIdentityImpl);

// --- Profile Logic ---

const getUserProfileImpl = async (userNumber, name = '') => {
    await loadDb();
    const today = getToday();
    const currentHour = getNowInTimezone().getUTCHours();
    const remaining = (key, max) => {
        const usage = imageDb[key]?.[userNumber];
        const count = usage?.date === today ? Number(usage.count) || 0 : 0;
        return `${Math.max(0, max - count)}/${max}`;
    };
    const periods = [['morning', 'Manhã'], ['afternoon', 'Tarde'], ['night', 'Noite']];
    const periodStatus = key => {
        const usage = imageDb[key]?.[userNumber];
        return periods.map(([period, label]) => `${usage?.date === today && usage[period] ? '❌' : '✅'} ${label}`).join(' | ');
    };
    const daily = [
        ['luckyBoxUsage', '!caixa'], ['scratchUsage', '!raspadinha'],
        ['treasureUsage', '!tesouro'], ['slotUsage', '!slot'],
        ['meteorUsage', '!meteoro'], ['giftUsage', '!gift']
    ].map(([key, command]) => {
        const usage = imageDb[key]?.[userNumber];
        return `${usage?.date === today && usage.used ? '❌ Usado' : '✅ Disponível'} — ${command}`;
    });
    const safeName = String(name).replace(/[\r\n*_~`]/g, '').slice(0, 60);
    const { hoursUntilReset, minutesUntilReset } = getTimeUntilReset();
    return [
        '👤 *SEU PERFIL*',
        ...(safeName ? [safeName] : []),
        '', '🎲 *Saldo disponível hoje*',
        `• !random: ${remaining('randomUsage', RANDOM_LIMIT)} restantes`,
        `• Reações: ${remaining('reactionUsage', REACTION_LIMIT)} restantes`,
        '', '🎯 *Jogos por período*',
        `!dice: ${periodStatus('diceUsage')}`,
        `!roleta: ${periodStatus('rouletteUsage')}`,
        `Período atual: ${currentHour < 12 ? 'Manhã' : currentHour < 18 ? 'Tarde' : 'Noite'}`,
        '✅ Ainda não usado | ❌ Já usado',
        '', '🎁 *Disponibilidade diária*', ...daily,
        '', `⚔️ Duelos: ${imageDb.duelStats[userNumber]?.wins||0} vitórias em ${imageDb.duelStats[userNumber]?.played||0} partidas (desde a atualização).`,
        `🎴 Álbum: ${Object.keys(imageDb.collections[userNumber]||{}).filter(id=>imageDb.collections[userNumber][id]>0).length} cartas diferentes. Use !album.`,
        '', `⏰ Renovação diária às 00h de Brasília (em ${hoursUntilReset}h ${minutesUntilReset}min).`,
        'Cartas, votos, ranking e saldos são exclusivos deste grupo.'
    ].join('\n');
};

// --- Clear All (Admin only) ---

const clearAllUsageImpl = async () => {
    await loadDb();
    
    const totalUsers = new Set([
        ...Object.keys(imageDb.randomUsage),
        ...Object.keys(imageDb.reactionUsage),
        ...Object.keys(imageDb.diceUsage),
        ...Object.keys(imageDb.rouletteUsage),
        ...Object.keys(imageDb.giftUsage),
        ...Object.keys(imageDb.luckyBoxUsage),
        ...Object.keys(imageDb.scratchUsage),
        ...Object.keys(imageDb.treasureUsage),
        ...Object.keys(imageDb.slotUsage),
        ...Object.keys(imageDb.meteorUsage),
        ...Object.keys(imageDb.adminUsage)
    ]).size;
    
    imageDb.randomUsage = {};
    imageDb.reactionUsage = {};
    imageDb.diceUsage = {};
    imageDb.rouletteUsage = {};
    imageDb.giftUsage = {};
    imageDb.luckyBoxUsage = {};
    imageDb.scratchUsage = {};
    imageDb.treasureUsage = {};
    imageDb.slotUsage = {};
    imageDb.meteorUsage = {};
    imageDb.adminUsage = {};
    imageDb.activeDuels = {};
    
    await saveDb();
    
    return `🔄 *Reset deste grupo executado!*\n\n✅ Resetados ${totalUsers} usuários deste grupo:\n├ Limites de !random zerados\n├ Limites de reações zerados\n├ Dados liberados (3 períodos)\n└ Giveaways e duelos resetados`;
};

// Explicit group routing at every public entry point.
export const handleImageRegistrationStep = inGroup((_instance, remoteJid) => remoteJid, handleImageRegistrationStepImpl);
export const sendRandomImage = inGroup((_instance, remoteJid) => remoteJid, sendRandomImageImpl);
export const sendImageCard = inGroup((_instance, remoteJid) => remoteJid, sendImageCardImpl);
export const handleReaction = inGroup(event => event.key?.remoteJid, handleReactionImpl);
export const checkAdmin = inGroup((...args) => args[1], checkAdminImpl);
export const playAdminChallenge = inGroup((...args) => args[2], playAdminChallengeImpl);
export const getLeaderboard = inGroup((...args) => args[0], getLeaderboardImpl);
export const playDice = inGroup((...args) => args[2], playDiceImpl);
export const playRoulette = inGroup((...args) => args[1], playRouletteImpl);
export const playLuckyBox = inGroup((...args) => args[1], playLuckyBoxImpl);
export const playScratchCard = inGroup((...args) => args[1], playScratchCardImpl);
export const playTreasureChest = inGroup((...args) => args[1], playTreasureChestImpl);
export const playSlotMachine = inGroup((...args) => args[1], playSlotMachineImpl);
export const playMeteorStorm = inGroup((...args) => args[1], playMeteorStormImpl);
export const startDuel = inGroup(remoteJid => remoteJid, startDuelImpl);
export const acceptDuel = inGroup(remoteJid => remoteJid, acceptDuelImpl);
export const giftToUser = inGroup((...args) => args[2], giftToUserImpl);
export const banUser = inGroup(() => '__moderation__', banUserImpl);
export const unbanUser = inGroup(() => '__moderation__', unbanUserImpl);
export const checkBan = inGroup(() => '__moderation__', checkBanImpl);
export const getUserProfile = inGroup((...args) => args[2], getUserProfileImpl);
export const clearAllUsage = inGroup((...args) => args[0], clearAllUsageImpl);


export function cardRarity(id){
    const value=parseInt(createHash('sha256').update(String(id)).digest('hex').slice(0,8),16)%100;
    return value<70?'Comum':value<92?'Rara':value<99?'Épica':'Lendária';
}
const cardLabel=c=>String(c.name||'Sem nome').replace(/[\r\n*_~`]/g,'').slice(0,60);
const cardByPrefix=prefix=>{
    if(typeof prefix!=='string'||!/^[a-f0-9-]{8,36}$/i.test(prefix))throw new InputError('Use o ID da carta exibido em !album (ao menos 8 caracteres).');
    const matches=imageDb.images.filter(c=>c.id.startsWith(prefix.toLowerCase()));
    if(matches.length!==1)throw new InputError('Carta não encontrada ou ID ambíguo neste grupo.');return matches[0];
};
const tradeByPrefix=prefix=>{
    if(typeof prefix!=='string'||!/^[a-f0-9-]{8,36}$/i.test(prefix))throw new InputError('Informe o ID da troca (ao menos 8 caracteres).');
    const matches=Object.values(imageDb.trades).filter(t=>t.id.startsWith(prefix.toLowerCase()));
    if(matches.length!==1)throw new InputError('Troca não encontrada ou ID ambíguo neste grupo.');return matches[0];
};
const hasCard=(user,id)=>(imageDb.collections[user]?.[id]||0)>0;
const getAlbumImpl=async(userNumber,page=1)=>{
    await loadDb();if(!Number.isInteger(page)||page<1)throw new InputError('Use !album ou !album NÚMERO_DA_PÁGINA.');
    const owned=imageDb.collections[userNumber]||{};const cards=imageDb.images.filter(c=>owned[c.id]>0).map(c=>({id:c.id,name:cardLabel(c),rarity:cardRarity(c.id),quantity:owned[c.id]}));
    cards.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
    const pending=Object.values(imageDb.trades).filter(t=>t.status==='pending'&&t.expiresAt>Date.now()&&(t.from===userNumber||t.to===userNumber)).map(t=>({id:t.id,from:t.from,to:t.to,give:cardLabel(imageDb.images.find(c=>c.id===t.give)||{}),want:cardLabel(imageDb.images.find(c=>c.id===t.want)||{}),expiresAt:t.expiresAt}));
    return {cards:cards.slice((page-1)*20,page*20),page,pages:Math.max(1,Math.ceil(cards.length/20)),distinct:cards.length,total:cards.reduce((n,c)=>n+c.quantity,0),deck:imageDb.images.length,pending};
};
const viewAlbumCardImpl=async(instance,group,userNumber,prefix)=>{
    await loadDb();const c=cardByPrefix(prefix);if(!hasCard(userNumber,c.id))throw new InputError('Essa carta não está no seu álbum deste grupo.');
    await sendImage(instance,group,c.base64,`🎴 ${cardLabel(c)} • ${cardRarity(c.id)}\nID: ${c.id.slice(0,8)} • Quantidade: ${imageDb.collections[userNumber][c.id]}`);
};
const proposeTradeImpl=async(group,from,to,givePrefix,wantPrefix,now=Date.now())=>{
    await loadDb();[from,to]=await resolveDuelNumbers(group,from,to);
    if(!from||!to||from===to)throw new InputError('Mencione outra pessoa para trocar cartas.');
    const give=cardByPrefix(givePrefix),want=cardByPrefix(wantPrefix);
    if(give.id===want.id)throw new InputError('Escolha duas cartas diferentes para a troca.');
    if(!hasCard(from,give.id)||!hasCard(to,want.id))throw new InputError('Cada participante precisa possuir a carta que vai oferecer neste grupo.');
    for(const t of Object.values(imageDb.trades))if(t.status==='pending'&&t.expiresAt<=now)t.status='expired';
    // Keep the latest 200 completed offers; never prune pending offers.
    const completed=Object.values(imageDb.trades).filter(t=>t.status!=='pending').sort((a,b)=>b.createdAt-a.createdAt);
    for(const t of completed.slice(200))delete imageDb.trades[t.id];
    const pending=Object.values(imageDb.trades).filter(t=>t.status==='pending');
    if(pending.length>=100||pending.filter(t=>t.from===from).length>=5)throw new InputError('Há muitas trocas pendentes. Cancele uma ou aguarde expirar.');
    const trade={id:uuidv4(),from,to,give:give.id,want:want.id,status:'pending',createdAt:now,expiresAt:now+600000};imageDb.trades[trade.id]=trade;await saveDb();
    return {id:trade.id,give:cardLabel(give),want:cardLabel(want),to};
};
const acceptTradeImpl=async(group,user,prefix,now=Date.now())=>{
    await loadDb();[user]=await resolveDuelNumbers(group,user);const trade=tradeByPrefix(prefix);
    if(trade.to!==user)throw new InputError('Só a pessoa que recebeu a proposta pode aceitar.');
    if(trade.status!=='pending')throw new InputError('Esta troca já foi encerrada.');
    if(trade.expiresAt<=now){trade.status='expired';await saveDb();throw new InputError('Esta proposta expirou. Crie outra troca.');}
    if(!hasCard(trade.from,trade.give)||!hasCard(trade.to,trade.want)){trade.status='failed';await saveDb();throw new InputError('Uma das cartas não está mais disponível. Nenhuma carta foi transferida.');}
    for(const [from,to,id]of [[trade.from,trade.to,trade.give],[trade.to,trade.from,trade.want]]){
        imageDb.collections[from][id]--;const owned=imageDb.collections[to] ||= {};owned[id]=(owned[id]||0)+1;
    }
    trade.status='accepted';trade.acceptedAt=now;await saveDb();return '✅ Troca concluída! Uma carta de cada lado foi transferida. Confira !album.';
};
const cancelTradeImpl=async(group,user,prefix)=>{
    await loadDb();[user]=await resolveDuelNumbers(group,user);const trade=tradeByPrefix(prefix);
    if(![trade.from,trade.to].includes(user))throw new InputError('Só os participantes podem cancelar esta proposta.');
    if(trade.status!=='pending')throw new InputError('Esta troca já foi encerrada.');trade.status='cancelled';await saveDb();return 'Proposta de troca cancelada.';
};
export const getAlbum=inGroup((...args)=>args[2],getAlbumImpl);
export const viewAlbumCard=inGroup((_instance,group)=>group,viewAlbumCardImpl);
export const proposeTrade=inGroup(group=>group,proposeTradeImpl);
export const acceptTrade=inGroup(group=>group,acceptTradeImpl);
export const cancelTrade=inGroup(group=>group,cancelTradeImpl);

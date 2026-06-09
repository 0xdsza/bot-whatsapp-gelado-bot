const REQUIRED = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY'];

export const validateEnv = () => {
    const missing = REQUIRED.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        throw new Error(
            `[startup] Missing required environment variables: ${missing.join(', ')}\n` +
            'Check your .env file and make sure all required variables are set.'
        );
    }
};

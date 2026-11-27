import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {quizQuestions} from '../src/content/quizQuestions.js';
const correct=id=>{const q=quizQuestions.find(q=>q.id==='v3-'+id);assert.ok(q,id);return q.options[q.answer];};
test('exemplos de programação produzem a alternativa marcada como correta',()=>{
    const cases={
        'prog-1':'let x = 3; x = x + 2; x;',
        'prog-2':'17 % 5', 'prog-3':"5 === '5'", 'prog-4':'2 + 3 * 4',
        'prog-5':'const a = [10,20,30]; a[1];',
        'prog-6':'let s = 0; for(let i=1;i<=3;i++){s+=i;} s;',
        'prog-7':'let times=0; for(let i=0;i<5;i++){times++;} times;',
        'prog-8':'function dobro(n){return n*2;} dobro(4);',
        'prog-9':'let x=4; if(x>5){x=10;}else{x=2;} x;',
        'prog-10':'let n=1; while(n<8){n*=2;} n;',
        'prog-13':'true && false',
        'prog-14':'let a=2; let b=a; b=7; a;',
        'prog-15':'const a=[1,2]; const b=a; b.push(3); a.length;'
    };
    for(const [id,source] of Object.entries(cases))assert.equal(correct(id),String(vm.runInNewContext(source,{}, {timeout:1000})),id);
    const even=correct('prog-11');
    for(let n=-4;n<=4;n++)assert.equal(vm.runInNewContext(even,{n}),[-4,-2,0,2,4].includes(n));
});
test('gabaritos numéricos de limites, derivadas e integral conferem por aproximação',()=>{
    const number=id=>{const parts=correct(id).split('/').map(Number);return parts.length===2?parts[0]/parts[1]:parts[0];};
    const close=(id,value)=>assert.ok(Math.abs(number(id)-value)<0.00001,id);
    const h=0.000001;
    for(const side of [-1,1]){
        let x=2+side*h;close('calc-1',3*x+1);
        x=1+side*h;close('calc-2',(x*x-1)/(x-1));
        x=side*h;close('calc-3',Math.sin(x)/x);close('calc-5',(Math.sqrt(1+x)-1)/x);
        x=2+side*h;close('calc-10',(x*x-4)/(x-2));
    }
    close('calc-4',1/1e8);close('calc-7',(2*1e16+3)/(5*1e16-1));
    close('calc-12',((3+h)**2-(3-h)**2)/(2*h));
    close('calc-13',(9-9)/(2*h));
    let integral=0;const steps=1000,width=2/steps;
    for(let i=0;i<steps;i++)integral+=(i*width+(i+1)*width)*width/2;
    close('calc-16',integral);
});
test('questões de arquitetura conferem capacidade, tempo de execução e representação',()=>{
    const answer=id=>{const q=quizQuestions.find(q=>q.id==='v4-'+id);assert.ok(q);return q.options[q.answer];};
    assert.equal(Number(answer('arch-11').split(' ')[0]),2**16/1024);
    assert.equal(Number(answer('arch-12').split(' ')[0]),256*64/1024);
    assert.equal(Number(answer('arch-14').split(' ')[0]),1e6*2/1e9*1000);
    assert.equal(Number(answer('arch-16').split(' ')[0].replace(',','.')),1/2e9*1e9);
    assert.equal(answer('arch-13'),'0x'+(0x12345678&0xff).toString(16));
    assert.equal(answer('arch-15'),'−'+2**7+' a '+(2**7-1));
});

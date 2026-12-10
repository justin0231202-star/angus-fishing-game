// One reusable, keyboard-friendly stepper for supplies and GM grants.
export function quantityPicker({name,value=1,max=999,disabled=false,onChange,document:doc=document}){
 const group=doc.createElement('div');group.className='quantity-picker';group.setAttribute('role','group');group.setAttribute('aria-label',name+'數量');
 const minus=doc.createElement('button'),input=doc.createElement('input'),plus=doc.createElement('button');
 minus.type=plus.type='button';minus.textContent='−';plus.textContent='＋';minus.setAttribute('aria-label','減少'+name+'數量');plus.setAttribute('aria-label','增加'+name+'數量');
 input.type='number';input.min='1';input.max=String(max);input.step='1';input.inputMode='numeric';input.setAttribute('aria-label',name+'購買數量');input.value=String(value);
 function set(n){value=Math.max(1,Math.min(max,Math.trunc(Number(n))||1));input.value=String(value);minus.disabled=disabled||value<=1;plus.disabled=disabled||value>=max;input.disabled=disabled;onChange?.(value);}
 minus.addEventListener('click',()=>set(value-1));plus.addEventListener('click',()=>set(value+1));input.addEventListener('change',()=>set(input.value));
 group.append(minus,input,plus);set(value);return group;
}

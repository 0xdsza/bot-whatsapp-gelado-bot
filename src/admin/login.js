document.querySelector('#login').addEventListener('submit',async event=>{
 event.preventDefault();const button=document.querySelector('button');button.disabled=true;
 try{const response=await fetch('/admin/api/login',{method:'POST',headers:{'Content-Type':'application/json','x-admin-request':'1'},body:JSON.stringify({password:document.querySelector('#password').value})});const data=await response.json();if(!response.ok)throw new Error(data.error);location.href='/admin/';}catch(error){document.querySelector('#error').textContent=error.message;}finally{button.disabled=false;}
});

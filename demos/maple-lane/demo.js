// Demo page behaviour: mobile menu, booking form check and (Maple Lane) cottage filter.
// The form never sends anything; it only shows a demo message.
const t=document.getElementById('menu-btn'),m=document.getElementById('menu');
t.addEventListener('click',()=>{const o=t.getAttribute('aria-expanded')==='true';t.setAttribute('aria-expanded',String(!o));m.classList.toggle('hidden',o);});
m.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{t.setAttribute('aria-expanded','false');m.classList.add('hidden');}));
const f=document.getElementById('enquiry'),err=document.getElementById('form-error');
f.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(f);
 if(!d.get('name')||!d.get('arrive')||!d.get('depart')){err.textContent='Add your name and both dates so we can check availability.';err.hidden=false;return;}
 if(d.get('depart')<=d.get('arrive')){err.textContent='Your departure date needs to be after your arrival date.';err.hidden=false;return;}
 err.hidden=true;
 const lines=['Hi! Booking enquiry from the website:','Name: '+d.get('name'),'Dates: '+d.get('arrive')+' to '+d.get('depart'),'Guests: '+d.get('guests')];
 if(d.has('unit'))lines.push('Cottage: '+d.get('unit'));
 if(d.has('bath'))lines.push('Bathroom: '+d.get('bath'));
 if(d.has('purpose'))lines.push('Visit: '+d.get('purpose'));
 if(d.get('spa'))lines.push('Interested in spa treatments');
 if(d.get('pet'))lines.push('Bringing a pet');
 if(d.get('note'))lines.push('Note: '+d.get('note'));
 err.textContent='Demo only: a live site would now open WhatsApp with this enquiry ready to send.';err.hidden=false;});

const chips=document.querySelectorAll('.chip'),units=document.querySelectorAll('.unit'),st=document.getElementById('unit-status');
chips.forEach(c=>c.addEventListener('click',()=>{chips.forEach(x=>x.setAttribute('aria-pressed','false'));c.setAttribute('aria-pressed','true');
 const g=+c.dataset.guests;let n=0;units.forEach(u=>{const fit=g===0||+u.dataset.max>=g;u.dataset.dim=String(!fit);if(fit)n++;});
 st.textContent=n+' cottages fit '+(g===0?'any group size':c.textContent);}));

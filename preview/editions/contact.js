(() => {
  if (!window.HTMLDialogElement || !document.querySelector('[data-contact]')) return;
  document.body.insertAdjacentHTML('beforeend', `<dialog id="contact-dialog" aria-labelledby="contact-title">
  <div class="form-head">
    <h2 id="contact-title">Contact James</h2>
    <button type="button" id="close-contact" aria-label="Close">×</button>
  </div>
  <p class="helper" id="form-status" role="status" aria-live="polite"></p>
  <form id="contact-form" method="post" hidden>
    <label>Your name<input name="name" autocomplete="name" maxlength="80" required></label>
    <label>Your email<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
    <label>Message<textarea name="message" rows="5" minlength="8" maxlength="2000" required placeholder="What would you like to talk about?"></textarea></label>
    <div class="guard" aria-hidden="true"><label>Leave this blank<input tabindex="-1" autocomplete="off" name="website"></label></div>
    <button type="submit">Send message</button>
  </form>
  <p class="helper"><a target="_blank" rel="noopener noreferrer" href="https://www.linkedin.com/in/jameskang2357">Message me on LinkedIn ↗</a></p>
</dialog>`);
  document.querySelectorAll('[data-contact]').forEach(a=>a.setAttribute('aria-haspopup','dialog'));
  const endpoint='https://70ejpy7ada.execute-api.us-west-2.amazonaws.com/contact';
  const dialog=document.getElementById('contact-dialog');
  const status=document.getElementById('form-status');
  const form=document.getElementById('contact-form');
  const send=form.querySelector('[type=submit]');
  const sent='Thank you. Your message is on its way to James.';
  let busy=false;
  async function request(options={}){
    const abort=new AbortController();
    const timer=setTimeout(()=>abort.abort(),13000);
    try{return await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal,...options});}
    finally{clearTimeout(timer)}
  }
  document.querySelectorAll('[data-contact]').forEach(link=>link.addEventListener('click',async event=>{
    if(!dialog.showModal || !location.protocol.startsWith('http') || event.metaKey || event.ctrlKey)return;
    event.preventDefault();
    dialog.showModal();
    if(busy||!form.hidden||dialog.dataset.checked)return;
    dialog.dataset.checked='true';
    status.textContent='Opening contact form…';
    try{
      const res=await request();
      if(!res.ok||!(await res.json()).ok)throw Error();
      status.textContent='Your message and reply address go directly to James.';
      form.hidden=false;
      if(dialog.open)form.elements.namedItem('name').focus();
    }catch{delete dialog.dataset.checked;status.textContent='For work or questions about a project, you can reach me on LinkedIn.';}
  }));
  document.getElementById('close-contact').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||form.hidden)return;
    const data=Object.fromEntries(new FormData(form));
    if(!data.name.trim()||data.message.trim().length<8){
      status.textContent='Please include your name and a message of at least 8 characters.';
      return;
    }
    busy=true; send.disabled=true;status.textContent='Sending…';
    try{
      const res=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(res.status===429)status.textContent='Too many messages. Please try again in a few minutes.';
      else if(res.status===400)status.textContent='Please check your name, email address and message.';
      else if(res.status===202&&(await res.json()).ok){
        status.textContent=sent;form.reset();form.hidden=true;
        if(dialog.open)document.getElementById('close-contact').focus();
      }else throw Error();
    }catch{status.textContent='Delivery could not be confirmed. Please try LinkedIn.';}
    finally{busy=false;send.disabled=false}
  });
})();
if (window.self !== window.top) {
  document.querySelectorAll('a[href]').forEach(link => {
    if (!link.getAttribute('href').startsWith('#') && !link.hasAttribute('data-contact')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  });
}

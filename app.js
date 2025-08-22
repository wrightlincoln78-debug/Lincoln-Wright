// Whitening Coach PRO logic with animations and countdown
(function(){
  const morningRotation = [
    "Marvis Classic Strong Mint",
    "Marvis Ginger Mint",
    "Marvis Aquatic Mint",
    "Marvis Jasmine Mint",
    "Marvis Cinnamon Mint",
    "Marvis Classic Strong Mint",
    "Marvis Amarelli Licorice"
  ];
  const gentleNight = ["Marvis Aquatic Mint","Marvis Jasmine Mint","Marvis Amarelli Licorice"];

  const startDateInput = document.getElementById('startDate');
  const sensitivityInput = document.getElementById('sensitivity');
  const remTimeInput = document.getElementById('remTime');
  const saveBtn = document.getElementById('saveBtn');
  const morningFlavorEl = document.getElementById('morningFlavor');
  const gentleFlavorEl = document.getElementById('gentleFlavor');
  const stripStepEl = document.getElementById('stripStep');
  const greetEl = document.getElementById('greet');
  const streakNum = document.getElementById('streakNum');

  const startTimerBtn = document.getElementById('startTimer');
  const resetTimerBtn = document.getElementById('resetTimer');
  const countdownEl = document.getElementById('countdown');

  const doneMorning = document.getElementById('doneMorning');
  const doneNight = document.getElementById('doneNight');
  const shareBtn = document.getElementById('shareBtn');
  const icsLink = document.getElementById('icsLink');

  function dateToInputValue(d){
    const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2, '0'), da = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${da}`;
  }
  function inputValueToDate(v){
    const [y,m,d] = v.split('-').map(Number);
    const dt = new Date(y, m-1, d);
    dt.setHours(0,0,0,0);
    return dt;
  }
  function defaultMonday(){
    const d = new Date();
    const mon = new Date(d);
    const day = (d.getDay()+6)%7; // Mon=0..Sun=6
    mon.setDate(d.getDate()-day);
    mon.setHours(0,0,0,0);
    return mon;
  }

  function load(){
    const s = JSON.parse(localStorage.getItem('wcp_settings') || '{}');
    startDateInput.value = s.startDate || dateToInputValue(defaultMonday());
    sensitivityInput.checked = !!s.sens;
    remTimeInput.value = s.rem || "20:30";
  }
  function save(){
    localStorage.setItem('wcp_settings', JSON.stringify({
      startDate: startDateInput.value,
      sens: sensitivityInput.checked,
      rem: remTimeInput.value
    }));
    render();
  }
  saveBtn.addEventListener('click', save);

  function weekIndex(start, today){
    const days = Math.floor((today - start)/(1000*60*60*24));
    let w = Math.floor(days/7)%4; if (w<0) w+=4; return w;
  }
  function weekdayIdx(d){ return (d.getDay()+6)%7; } // Mon=0..Sun=6

  function stripNight(weekIdx, weekday, sens){
    if (sens){
      if (weekIdx<=1) return [0,3].includes(weekday); // Mon, Thu
      return [2].includes(weekday); // Wed
    }
    if (weekIdx<=1) return weekday<=4; // Mon..Fri
    return [0,2,4].includes(weekday); // Mon/Wed/Fri
  }

  function render(){
    const now = new Date();
    const start = inputValueToDate(startDateInput.value);
    const wIdx = weekIndex(start, now);
    const wd = weekdayIdx(now);
    const morningFlavor = morningRotation[wd];
    const gentle = gentleNight[(wd + wIdx) % gentleNight.length];

    // Greeting
    const hours = now.getHours();
    greetEl.textContent = hours < 12 ? "Good morning — let's brighten today" :
                           hours < 18 ? "Good afternoon — keep the shine going" :
                           "Good evening — night routine time";

    morningFlavorEl.textContent = morningFlavor;
    gentleFlavorEl.textContent = gentle;

    const isStrip = stripNight(wIdx, wd, sensitivityInput.checked);
    stripStepEl.innerHTML = isStrip
      ? 'Apply <b>whitening strips</b> (follow pack time, usually ~30 min). <span class="warn">Don’t sleep with them.</span>'
      : '<em>No strips tonight — enamel rest.</em>';

    // Calendar ICS build
    const ics = buildICS(start, sensitivityInput.checked, remTimeInput.value);
    const blob = new Blob([ics], {type:'text/calendar'});
    icsLink.href = URL.createObjectURL(blob);

    // Streak tracking
    const todayKey = new Date().toDateString();
    const history = JSON.parse(localStorage.getItem('wcp_history') || '{}');
    const streak = computeStreak(history);
    streakNum.textContent = streak;
  }

  function computeStreak(history){
    // history: { 'Mon Sep 02 2025': {m:true, n:true} }
    // compute consecutive days with any completion from today backwards
    let streak = 0;
    let d = new Date();
    for(;;){
      const key = d.toDateString();
      if (history[key] && (history[key].m || history[key].n)){ streak++; }
      else break;
      d.setDate(d.getDate()-1);
    }
    return streak;
  }

  // Mark done handlers
  function mark(part){
    const key = new Date().toDateString();
    const history = JSON.parse(localStorage.getItem('wcp_history') || '{}');
    history[key] = history[key] || {m:false,n:false};
    history[key][part] = true;
    localStorage.setItem('wcp_history', JSON.stringify(history));
    render();
    try { navigator.vibrate && navigator.vibrate([20,30,20]); } catch(e){}
  }
  doneMorning.addEventListener('click', ()=> mark('m'));
  doneNight.addEventListener('click', ()=> mark('n'));

  // Share today
  shareBtn.addEventListener('click', async ()=>{
    const text = `Today's Whitening Plan:\\nMorning: ${morningFlavorEl.textContent}\\nNight: Whitening Mint -> ${(stripStepEl.textContent.includes('No strips') ? 'No strips' : 'Strips')} -> Gentle brush: ${gentleFlavorEl.textContent}`;
    try{
      if (navigator.share){
        await navigator.share({title:"Whitening Coach PRO", text});
      } else {
        await navigator.clipboard.writeText(text);
        alert("Copied today’s plan ✅");
      }
    }catch(e){ console.log(e); }
  });

  // Timer
  let timerId = null;
  let remaining = 30*60; // seconds
  function updateCountdown(){
    const s = remaining % 60;
    const m = Math.floor(remaining/60)%60;
    const h = Math.floor(remaining/3600);
    countdownEl.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  updateCountdown();

  startTimerBtn.addEventListener('click', ()=>{
    if (timerId) return;
    remaining = 30*60;
    updateCountdown();
    timerId = setInterval(()=>{
      remaining--;
      if (remaining <= 0){
        clearInterval(timerId); timerId = null;
        updateCountdown();
        alert("Timer done! Do your gentle second brush now 🦷");
        try { navigator.vibrate && navigator.vibrate([60,80,60]); } catch(e){}
      } else updateCountdown();
    }, 1000);
  });
  resetTimerBtn.addEventListener('click', ()=>{
    if (timerId){ clearInterval(timerId); timerId = null; }
    remaining = 30*60;
    updateCountdown();
  });

  // ICS generator
  function buildICS(startDate, sensitivity, timeStr){
    const lines = [];
    lines.push("BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Whitening Coach PRO//EN");
    function addEvent(date, title, desc, time){
      const [hh,mm] = time.split(':').map(Number);
      const dt = new Date(date);
      dt.setHours(hh, mm, 0, 0);
      const stamp = new Date();
      const fmt = d => `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}00`;
      const uid = `wcp-${dt.getTime()}-${Math.random().toString(36).slice(2)}@local`;
      lines.push("BEGIN:VEVENT",
        `UID:${uid}`,
        `DTSTAMP:${fmt(stamp)}`,
        `DTSTART:${fmt(dt)}`,
        `SUMMARY:${title}`,
        `DESCRIPTION:${desc}`,
        "END:VEVENT");
    }
    const start = inputValueToDate(startDateInput.value);
    const totalDays = 7*12;
    for(let i=0;i<totalDays;i++){
      const day = new Date(start);
      day.setDate(start.getDate()+i);
      const wIdx = Math.floor(i/7)%4;
      const wd = i%7;
      const isStrip = stripNight(wIdx, wd, sensitivity);
      if (isStrip){
        addEvent(day, "Whitening Strips Tonight", "Brush with Whitening Mint → strips → rinse → gentle brush after 30 min.", timeStr);
      }
    }
    lines.push("END:VCALENDAR");
    return lines.join("\\r\\n");
  }

  // Install prompt (PWA)
  let deferredPrompt;
  const installBtn = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', e=>{
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', async ()=>{
    installBtn.disabled = true;
    if (deferredPrompt){
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
    }
    installBtn.hidden = true;
  });

  // Service worker
  if ('serviceWorker' in navigator){
    window.addEventListener('load', ()=> navigator.serviceWorker.register('service-worker.js'));
  }

  load();
  render();
})();
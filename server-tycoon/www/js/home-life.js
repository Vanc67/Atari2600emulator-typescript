/* Beta 1.1 · «Жизнь дома»: additive lifestyle scene, all original tabs remain one tap away. */
(function () {
  'use strict';
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const seasons = { winter:'Зима', spring:'Весна', summer:'Лето', autumn:'Осень' };
  const weather = { snow:'Снег', rain:'Дождь', cloudy:'Облачно', clear:'Ясно', fog:'Туман' };
  const oldTabs = ['farm','market','inventory','stats','pc-workshop','pc-market','pc-inventory','pc-stats'];
  const moods = ['Тихий вечер дома','За окном — обычный день в районе','Кот занял лучшее место','Пора налить свежего чая','Компьютер гудит, город живёт'];
  const protoGame = window.ServerTycoonGame && ServerTycoonGame.prototype;
  if (protoGame && !protoGame.homeLifeNormalize) {
    const normalize = protoGame.normalize;
    protoGame.normalize = function () {
      normalize.call(this);
      this.state.homeLife = Object.assign({ season:'winter', weather:'snow', autoWeather:false, roomStyle:'khrushchev', decor:{ cat:true, tea:true, bookshelf:true, plants:true }, interactions:{ cat:0, tea:0, pc:0, window:0 }, mood:0 }, this.state.homeLife || {});
      this.state.homeLife.decor = Object.assign({ cat:true, tea:true, bookshelf:true, plants:true }, this.state.homeLife.decor || {});
      this.state.homeLife.interactions = Object.assign({ cat:0, tea:0, pc:0, window:0 }, this.state.homeLife.interactions || {});
      this.state.settings = Object.assign({ homeSceneEnabled:true, homeSounds:true }, this.state.settings || {});
    };
    protoGame.homeLifeNormalize = true;
  }
  function init() {
    const ui = window.serverTycoonUI;
    if (!ui || ui.homeLifeLoaded) return;
    const proto = Object.getPrototypeOf(ui);
    ui.homeLifeLoaded = true;
    document.title = 'Сисадница · Server Tycoon Beta 1.1 — жизнь дома и компьютерная мастерская';
    ui.homePreviousTab = ui.tab;
    ui.homeAudioNodes = null;
    const baseNav = proto.renderNav;
    proto.renderNav = function () {
      baseNav.call(this);
      if (this.tab === 'home-life') { const brand=document.querySelector('.brand-copy strong'),tag=document.querySelector('.brand-copy span'); if(brand)brand.textContent='СИСАДНИЦА'; if(tag)tag.textContent='BETA 1.1 · ДОМАШНЯЯ ЖИЗНЬ'; }
      const settings = this.game.state.settings || {};
      if (!settings.homeSceneEnabled) return;
      const nav = document.querySelector('#bottomNav');
      if (!nav || nav.querySelector('[data-tab="home-life"]')) return;
      nav.classList.add('has-home-life');
      const button = document.createElement('button');
      button.className = `nav-button home-life-nav ${this.tab === 'home-life' ? 'active' : ''}`;
      button.dataset.tab = 'home-life'; button.setAttribute('aria-label','Моя комната');
      button.innerHTML = '<span class="home-nav-icon">⌂</span><span>Комната</span>';
      nav.appendChild(button);
    };
    const baseView = proto.renderView;
    proto.renderView = function () {
      if (this.tab !== 'home-life') { stopRoomSound(this); return baseView.call(this); }
      this.view.innerHTML = homeScene(this);
      this.view.classList.remove('view'); void this.view.offsetWidth; this.view.classList.add('view');
      syncRoomSound(this);
    };
    const baseSwitch = proto.switchTab;
    proto.switchTab = function (tab) {
      if (tab !== 'home-life' && this.tab === 'home-life') this.homePreviousTab = tab;
      if (tab === 'home-life' && this.tab !== 'home-life') { this.homePreviousTab = oldTabs.includes(this.tab) ? this.tab : (this.game.state.campaignMode === 'pc' ? 'pc-workshop' : 'farm'); this.tab='home-life'; this.closeModal(); this.render(); window.scrollTo({top:0,behavior:'auto'}); return; }
      baseSwitch.call(this, tab);
    };
    const baseAction = proto.handleAction;
    proto.handleAction = function (action, element, event) {
      const life = this.game.state.homeLife;
      switch (action) {
        case 'home-open-machine': {
          stopRoomSound(this); const id = element.dataset.id;
          if (element.dataset.kind === 'pc' && this.openPC) this.openPC(id); else if (this.openServer) this.openServer(id); return;
        }
        case 'home-scene-classic': this.switchTab(oldTabs.includes(this.homePreviousTab) ? this.homePreviousTab : (this.game.state.campaignMode === 'pc' ? 'pc-workshop' : 'farm')); this.toast('Классический интерфейс открыт. Комната всегда доступна отдельной вкладкой.', 'success'); return;
        case 'home-scene-enable': this.game.state.settings.homeSceneEnabled = true; this.game.save(); this.renderNav(); this.renderView(); return;
        case 'home-season': life.season = element.dataset.value; life.weather = ({winter:'snow',spring:'rain',summer:'clear',autumn:'rain'})[life.season]; this.game.save(); this.renderView(); return;
        case 'home-weather': life.weather = element.dataset.value; life.autoWeather = false; this.game.save(); this.renderView(); return;
        case 'home-weather-roll': { const options = Object.keys(weather).filter(key => life.season !== 'winter' || key !== 'rain'); life.weather = options[Math.floor(Math.random()*options.length)]; life.autoWeather = true; this.game.save(); this.renderView(); return; }
        case 'home-decor': life.decor[element.dataset.item] = !life.decor[element.dataset.item]; this.game.save(); this.renderView(); return;
        case 'home-interact': {
          const item = element.dataset.item; life.interactions[item] = (life.interactions[item] || 0) + 1; life.mood = (life.mood + 1) % moods.length;
          const lines = { cat:'Кот довольно мурлыкнул и снова устроился у тёплого компьютера. Мур-мур.', tea:'Чайник зашумел. В кружке свежий чай — самое время сделать паузу.', pc:'Вентиляторы раскручиваются: знакомый гул старого доброго железа.', window:'На улице идёт своя жизнь: прохожие, машины и свет в окнах соседей.' };
          if (item === 'pc') { /* PC power and tuning remain available in the equipment list. */ }
          if (this.audio) { this.audio.unlock(); this.audio.sfx(item === 'cat' ? 'success' : 'click'); }
          if (item === 'pc') { const pcState=this.game.state.pc; const machine=pcState&&pcState.computers&&pcState.computers.find(candidate=>candidate.powered)||pcState&&pcState.computers&&pcState.computers[0]; if (machine&&this.game.togglePCPower) this.game.togglePCPower(machine.id); else { const server=this.game.state.servers.find(candidate=>candidate.powered)||this.game.state.servers[0]; if(server)this.game.togglePower(server.id); } }
          this.game.save(); this.toast(lines[item] || moods[life.mood], 'success'); this.renderView(); return;
        }
        case 'home-toggle-sound': this.game.state.settings.homeSounds = !this.game.state.settings.homeSounds; if (!this.game.state.settings.homeSounds) stopRoomSound(this); else { if(this.audio)this.audio.unlock(); syncRoomSound(this,true); } this.game.save(); this.renderView(); return;
        case 'home-scroll-settings': { const panel=this.view.querySelector('.home-controls'); if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'}); return; }
        case 'home-open-classic': { const target = this.homePreviousTab || (this.game.state.campaignMode === 'pc' ? 'pc-workshop' : 'farm'); this.switchTab(target); return; }
        default: return baseAction.call(this, action, element, event);
      }
    };
    const baseTick = proto.onTick;
    proto.onTick = function () {
      const result = baseTick.call(this);
      if (this.tab === 'home-life') { const minute=this.game.state.campaignMode==='pc'&&this.game.state.pc?this.game.state.pc.minute||0:this.game.state.minute||0; const time=`${String(Math.floor(minute/60)%24).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`; const clock=this.view.querySelector('.home-clock span'),wall=this.view.querySelector('.home-wall-clock'); if(clock)clock.textContent=time;if(wall)wall.textContent=time;syncRoomSound(this); }
      if (this.tab === 'home-life' && this.game.state.homeLife.autoWeather && !this.game.state.paused && this.game.state.minute % 180 === 0 && Math.random() < .012) {
        const keys = Object.keys(weather).filter(key => this.game.state.homeLife.season !== 'winter' || key !== 'rain');
        this.game.state.homeLife.weather = keys[Math.floor(Math.random()*keys.length)]; this.renderView(); this.game.save();
      }
      return result;
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden && window.serverTycoonUI) stopRoomSound(window.serverTycoonUI); });
    ui.renderNav();
  }
  function homeScene(ui) {
    const state = ui.game.state; const life = state.homeLife; const pcMode = state.campaignMode === 'pc';
    const room = pcMode ? null : ui.game.room();
    const clockMinute = pcMode && state.pc ? (state.pc.minute || 0) : state.minute || 0;
    const hourNumber=Math.floor(clockMinute/60)%24; const hour = String(hourNumber).padStart(2,'0'); const minute = String(clockMinute % 60).padStart(2,'0'); const timeOfDay=hourNumber>=22||hourNumber<5?'night':hourNumber>=18?'evening':hourNumber<7?'dawn':'day';
    const weatherLabel = weather[life.weather] || 'Облачно'; const seasonLabel = seasons[life.season] || 'Зима';
    const outside = `${life.season} ${life.weather}`;
    const pcMachines = pcMode && state.pc && state.pc.started ? (state.pc.computers || []) : [];
    const onlinePCs = pcMachines.filter(machine => machine.powered);
    const serverOnline = (state.servers || []).filter(server => server.powered);
    const machines = pcMode ? pcMachines.slice(0,4).map(machine => `<button class="home-machine" data-action="home-open-machine" data-kind="pc" data-id="${esc(machine.id)}"><span class="home-machine-screen ${machine.powered?'lit':''}">▰</span><span><b>${esc(machine.name || machine.model || 'Мой ПК')}</b><small>${machine.powered?'Включён':'Выключен'} · ${esc(machine.cpu || 'компьютер')}</small></span><i class="${machine.powered?'is-on':''}"></i></button>`).join('') : (state.servers || []).slice(0,4).map(machine => `<button class="home-machine" data-action="home-open-machine" data-kind="server" data-id="${esc(machine.id)}"><span class="home-machine-screen ${machine.powered?'lit':''}">▥</span><span><b>${esc(machine.name || machine.chassis.name)}</b><small>${machine.powered?'Работает':'Выключен'} · ${esc(machine.status || 'сервер')}</small></span><i class="${machine.powered?'is-on':''}"></i></button>`).join('');
    const machineCount = pcMode ? pcMachines.length : state.servers.length; const activeCount = pcMode ? onlinePCs.length : serverOnline.length;
    const decor = life.decor;
    return `<div class="home-life-page season-${esc(life.season)} weather-${esc(life.weather)} time-${timeOfDay}">
      <header class="home-life-head"><div><span class="home-kicker">БЕТА 1.1 · ДОМАШНИЙ РЕЖИМ</span><h1>Моя комната</h1><p>Сисадминская жизнь за пределами экрана. Железо шумит, кот греется, город за окном не спит.</p></div><div class="home-clock"><span>${hour}:${minute}</span><small>${seasonLabel} · ${weatherLabel}</small></div></header>
      <div class="home-scene-grid"><section class="home-room-scene" aria-label="Домашняя комната">
        <div class="home-wall"><div class="home-ceiling-light"></div><div class="home-wall-clock">${hour}:${minute}</div>
          <div class="home-window"><div class="home-sky"><span class="home-sun"></span><span class="home-cloud cloud-a"></span><span class="home-cloud cloud-b"></span><div class="home-city"><i class="block block-a"></i><i class="block block-b"></i><i class="block block-c"></i><i class="block block-d"></i><i class="block block-e"></i></div><div class="home-street"><span class="home-pedestrian person-a"></span><span class="home-pedestrian person-b"></span><span class="home-car car-a"></span><span class="home-car car-b"></span></div><div class="home-weather-layer"></div></div><div class="home-window-frame"><i></i><b></b></div><span class="home-window-label">${life.roomStyle === 'khrushchev' ? 'районная хрущёвка · двор' : 'за окном'}</span></div>
          <div class="home-shelf"><div class="shelf-books"><i></i><i></i><i></i><i></i><i></i></div>${decor.plants?'<div class="shelf-plant"><i></i><b></b></div>':''}<span class="shelf-photo">◉</span></div>
          <div class="home-poster">${pcMode?'СОБИРАЙ · ЧИНИ · ИГРАЙ':'СЕРВЕРНАЯ — ЭТО ДОМ'}</div>
          <div class="home-desk"><div class="home-monitor monitor-main"><div class="monitor-frame"><div class="monitor-screen"><span>SYS://HOME</span><b>${activeCount} ONLINE</b><i>CPU ▰▰▰▱▱</i><small>город · железо · жизнь</small></div></div><div class="monitor-stand"></div></div><div class="home-monitor monitor-small"><div class="monitor-frame"><div class="monitor-screen screen-amber"><span>BIOS</span><b>POST OK</b><i>READY_</i></div></div><div class="monitor-stand"></div></div><div class="home-keyboard">▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰</div><div class="home-mouse"></div>
            ${decor.tea?'<button class="home-tea" data-action="home-interact" data-item="tea" aria-label="Налить чай"><span class="tea-steam"></span><i></i><b></b><small>чай</small></button>':''}
            <button class="home-tower" data-action="home-interact" data-item="pc" aria-label="Послушать компьютер"><span class="tower-drive"></span><i></i><i></i><b>PC</b><em></em></button>
            ${decor.cat?'<button class="home-cat" data-action="home-interact" data-item="cat" aria-label="Погладить кота"><span class="cat-tail"></span><span class="cat-body"></span><span class="cat-head"><i></i><b></b><em></em></span><small>мррр</small></button>':''}
          </div><div class="home-floor"><span class="home-rug"></span><span class="home-cable"></span><span class="home-slippers">⌁　⌁</span></div>
        </div><div class="home-scene-caption"><span>🏠 ${room ? esc(room.name) : 'Дом · место силы'}</span><span>🖥 ${machineCount} устройств · ${activeCount} включено</span><span>🕰 ${hour}:${minute}</span></div>
      </section>
      <aside class="home-life-side"><section class="home-widget home-forecast"><div class="home-widget-title"><span>ОКНО В ГОРОД</span><button data-action="home-interact" data-item="window">Смотреть</button></div><strong>${seasonLabel.toLowerCase()}, ${weatherLabel.toLowerCase()}</strong><p>Двор панельного района · прохожие, машины и огни соседних окон.</p><div class="home-forecast-tags"><span>${life.season==='winter'?'−6 °C':life.season==='summer'?'+21 °C':'+8 °C'}</span><span>Люди во дворе</span><span>Машины</span></div></section>
        <section class="home-widget home-machines-widget"><div class="home-widget-title"><span>МОЁ ЖЕЛЕЗО</span><small>${activeCount}/${machineCount} ONLINE</small></div>${machines || '<div class="home-empty">Здесь пока тихо. Начни кампанию — и поставь первый компьютер на стол.</div>'}<button class="home-classic-link" data-action="home-open-classic">Открыть мастерскую и всё железо →</button></section>
        <section class="home-widget home-mood"><span class="home-mood-mark">•</span><div><small>СЕЙЧАС</small><b>${moods[life.mood % moods.length]}</b><p>Чай налит ${life.interactions.tea} раз · кот поглажен ${life.interactions.cat} раз</p></div></section>
      </aside></div>
      <section class="home-controls"><div class="home-controls-head"><div><span class="home-kicker">НАСТРОИТЬ АТМОСФЕРУ</span><h2>Погода, сезон и привычный интерфейс</h2></div><button class="btn btn-ghost" data-action="home-scene-classic">Вернуться к классическому интерфейсу</button></div><div class="home-control-grid"><label><span>Сезон · погодные читы</span><select data-home-season>${Object.entries(seasons).map(([id,label])=>`<option value="${id}" ${life.season===id?'selected':''}>${label}</option>`).join('')}</select></label><label><span>Погода</span><select data-home-weather>${Object.entries(weather).filter(([id])=>life.season!=='winter'||id!=='rain').map(([id,label])=>`<option value="${id}" ${life.weather===id?'selected':''}>${label}</option>`).join('')}</select></label><button class="home-random-weather" data-action="home-weather-roll">Случайная погода</button><div class="home-decor-toggles"><span>Комната</span>${[['cat','Кот'],['tea','Чай'],['bookshelf','Полка'],['plants','Растения']].map(([id,label])=>`<button class="${decor[id]?'selected':''}" data-action="home-decor" data-item="${id}">${decor[id]?'✓':'＋'} ${label}</button>`).join('')}</div><label class="home-sound-toggle"><span>Звуковая атмосфера комнаты</span><button data-action="home-toggle-sound">${state.settings.homeSounds?'Включена':'Выключена'}</button><small>Мягкий гул вентиляторов, HDD, ветер/дождь за окном.</small></label><button class="home-open-settings" data-action="home-scroll-settings">Настройки и управление</button></div><p class="home-preserve-note">Классическая ферма, PC-мастерская, Авито, сборка, системы, читы и сохранения остаются на месте. Новая комната — дополнительный режим, а не замена.</p></section>
    </div>`;
  }
  function syncRoomSound(ui, force) {
    const settings = ui.game.state.settings || {}; if (!settings.homeSounds || ui.tab !== 'home-life' || document.hidden) { stopRoomSound(ui); return; }
    if (!ui.audio || !ui.audio.unlocked) return;
    const ctx = ui.audio.ensureContext(); if (!ctx) return;
    if (ui.homeAudioNodes) { if (force) updateRoomSound(ui); return; }
    const makeOsc = (type, freq, gainValue, bus) => { const osc=ctx.createOscillator(), gain=ctx.createGain(); osc.type=type; osc.frequency.value=freq; gain.gain.value=gainValue; osc.connect(gain); gain.connect(bus); osc.start(); return {osc,gain}; };
    const bus=ctx.createGain(); bus.gain.value=.48; bus.connect(ctx.destination);
    const mains=makeOsc('sine',50,.0025,bus), fan=makeOsc('triangle',74,.007,bus), hdd=makeOsc('sine',113,.0015,bus);
    const length=ctx.sampleRate*2; const buffer=ctx.createBuffer(1,length,ctx.sampleRate); const data=buffer.getChannelData(0); let last=0; for(let i=0;i<length;i++){const white=Math.random()*2-1;last=(last+.018*white)/1.018;data[i]=last*2.5;}
    const noise=ctx.createBufferSource(); noise.buffer=buffer; noise.loop=true; const filter=ctx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=850; const ng=ctx.createGain(); ng.gain.value=.00001; noise.connect(filter);filter.connect(ng);ng.connect(bus);noise.start();
    ui.homeAudioNodes={ctx,bus,mains,fan,hdd,noise,filter,ng}; updateRoomSound(ui);
  }
  function updateRoomSound(ui) { const n=ui.homeAudioNodes;if(!n)return; const life=ui.game.state.homeLife; const now=n.ctx.currentTime; n.ng.gain.setTargetAtTime(life.weather==='rain'||life.weather==='snow'?.0012:.00035,now,.8);n.filter.frequency.setTargetAtTime(life.weather==='rain'?1150:650,now,.8);const powered=ui.game.state.campaignMode==='pc'?(ui.game.state.pc?.computers||[]).filter(m=>m.powered).length:(ui.game.state.servers||[]).filter(m=>m.powered).length;n.fan.gain.gain.setTargetAtTime(.003+Math.min(4,powered)*.0018,now,.5); }
  function stopRoomSound(ui) { const n=ui.homeAudioNodes;if(!n)return;try{n.noise.stop();n.mains.osc.stop();n.fan.osc.stop();n.hdd.osc.stop();n.bus.disconnect();}catch(_){}ui.homeAudioNodes=null; }
  if (typeof document !== 'undefined') document.addEventListener('change', event => { const ui=window.serverTycoonUI;if(!ui)return;if(event.target.matches('[data-home-season]')){ui.game.state.homeLife.season=event.target.value;ui.game.state.homeLife.weather=({winter:'snow',spring:'rain',summer:'clear',autumn:'rain'})[event.target.value];ui.game.save();ui.renderView();}if(event.target.matches('[data-home-weather]')){ui.game.state.homeLife.weather=event.target.value;ui.game.state.homeLife.autoWeather=false;ui.game.save();ui.renderView();}});
  if (window.addEventListener) window.addEventListener('DOMContentLoaded', init);
})();

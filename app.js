(function(){
  "use strict";

  var LADDER=[100,200,300,500,1000,2000,4000,8000,16000,32000];
  var ROUND=10;
  var LETTERS=["أ","ب","ج","د"];
  var STORE_KEY="tahadi_ar_v2";
  var TEACHER_WA="201141020060";
  var MILESTONES=[5000,10000,20000];

  function ar(n){ return String(n).replace(/[0-9]/g,function(d){return "٠١٢٣٤٥٦٧٨٩"[+d];}); }
  function shuffle(a){ for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t;} return a; }
  function $(id){ return document.getElementById(id); }

  // ---------- التخزين ----------
  var DEFAULT_ST={total:0, best:0, rounds:0, wins:0, name:"", muted:false, ttsMuted:false, shown:[], played:[]};
  function loadST(){
    try{
      var raw=localStorage.getItem(STORE_KEY);
      if(!raw){ return JSON.parse(JSON.stringify(DEFAULT_ST)); }
      var o=JSON.parse(raw), st=JSON.parse(JSON.stringify(DEFAULT_ST));
      for(var k in st){ if(o[k]!==undefined){ st[k]=o[k]; } }
      if(!(st.shown instanceof Array)){ st.shown=[]; }
      if(!(st.played instanceof Array)){ st.played=[]; }
      return st;
    }catch(e){ return JSON.parse(JSON.stringify(DEFAULT_ST)); }
  }
  function saveST(){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(ST)); }catch(e){} }
  var ST=loadST();

  // ---------- الموسيقى ----------
  var music=$("bg-music");
  var musicStarted=false;
  function targetVol(){ return isGame() ? 0.16 : 0.32; }
  function isGame(){ return $("screen-game").classList.contains("is-active"); }
  function playMusic(){
    if(!music || ST.muted){ return; }
    music.volume=targetVol();
    var p=music.play();
    if(p && p.catch){ p.catch(function(){}); }
    musicStarted=true;
  }
  var volTimer=null;
  function fadeTo(target){
    if(!music){ return; }
    if(volTimer){ clearInterval(volTimer); }
    var cur=music.volume, steps=14, i=0;
    volTimer=setInterval(function(){
      i++;
      music.volume=Math.max(0, Math.min(1, cur+(target-cur)*(i/steps)));
      if(i>=steps){ clearInterval(volTimer); volTimer=null; }
    }, 32);
  }
  function syncVol(){ fadeTo(targetVol()); }
  function setMuteUI(){
    var b=$("btn-mute");
    b.classList.toggle("is-muted", !!ST.muted);
    b.setAttribute("aria-pressed", ST.muted ? "true" : "false");
    b.setAttribute("aria-label", ST.muted ? "تشغيل الموسيقى" : "كتم الموسيقى");
    var v=$("btn-tts");
    v.classList.toggle("is-muted", !!ST.ttsMuted);
    v.setAttribute("aria-pressed", ST.ttsMuted ? "true" : "false");
    v.setAttribute("aria-label", ST.ttsMuted ? "تشغيل النطق" : "كتم النطق");
  }
  $("btn-mute").addEventListener("click", function(){
    ST.muted=!ST.muted; saveST(); setMuteUI();
    if(ST.muted){ if(music){ music.pause(); } }
    else { playMusic(); }
  });
  document.addEventListener("click", function once(){
    document.removeEventListener("click", once);
    playMusic();
  }, false);
  setMuteUI();

  // ---------- النطق (Web Speech API) ----------
  var synth = window.speechSynthesis || null;
  var voices = [];
  var ttsSafety = null;
  function loadVoices(){ try{ voices = synth ? synth.getVoices() : []; }catch(e){ voices = []; } }
  if(synth){
    loadVoices();
    if(typeof synth.onvoiceschanged!=="undefined"){ synth.onvoiceschanged = loadVoices; }
  }
  function pickVoice(){
    var ar = voices.filter(function(v){ return /^ar/i.test(v.lang || ""); });
    var eg = ar.filter(function(v){ return /^ar[-_]EG/i.test(v.lang); })[0];
    var sa = ar.filter(function(v){ return /^ar[-_]SA/i.test(v.lang); })[0];
    return eg || sa || ar[0] || null;
  }
  function hasArabicVoice(){ return !!pickVoice(); }
  function stopSpeech(){
    if(!synth){ return; }
    try{ synth.cancel(); }catch(e){}
    if(ttsSafety){ clearTimeout(ttsSafety); ttsSafety=null; }
    fadeTo(targetVol());
  }
  function speak(text){
    if(!synth || !text){ return; }
    try{ synth.cancel(); }catch(e){}
    var u=new SpeechSynthesisUtterance(text);
    var v=pickVoice();
    if(v){ u.voice=v; u.lang=v.lang; } else { u.lang="ar-EG"; }
    u.rate=0.9; u.pitch=1; u.volume=1;
    u.onstart=function(){
      fadeTo(0.05);
      if(ttsSafety){ clearTimeout(ttsSafety); }
      ttsSafety=setTimeout(function(){ ttsSafety=null; fadeTo(targetVol()); }, 40000);
    };
    u.onend=function(){ if(ttsSafety){ clearTimeout(ttsSafety); ttsSafety=null; } fadeTo(targetVol()); };
    u.onerror=function(){ if(ttsSafety){ clearTimeout(ttsSafety); ttsSafety=null; } fadeTo(targetVol()); };
    try{ synth.speak(u); }catch(e){ fadeTo(targetVol()); }
  }
  function speakQuestion(){
    if(!S.queue.length){ return; }
    var it=S.queue[S.idx];
    var t=it.q + ". الاختيارات: ";
    for(var i=0;i<it.o.length;i++){ t += LETTERS[i] + " " + it.o[i] + ". "; }
    speak(t);
  }
  $("btn-speak").addEventListener("click", function(){
    if(!hasArabicVoice()){ showVoiceNote(); return; }
    speakQuestion();
  });
  function showVoiceNote(){
    var n=$("tts-note");
    if(!n){ return; }
    n.hidden=false;
    if(ttsSafety){ clearTimeout(ttsSafety); }
    ttsSafety=setTimeout(function(){ n.hidden=true; ttsSafety=null; }, 9000);
  }
  $("btn-tts").addEventListener("click", function(){
    ST.ttsMuted=!ST.ttsMuted; saveST(); setMuteUI();
    if(ST.ttsMuted){ stopSpeech(); } else { speakQuestion(); }
  });

  // ---------- التنقل ----------
  var BANK={ nahw:window.Q_NAHW||[], balagha:window.Q_BALAGHA||[], adab:window.Q_ADAB||[] };
  var BRANCH_NAME={nahw:"النحو", balagha:"البلاغة", adab:"الأدب"};
  var DIFF_NAME={easy:"سهل", medium:"متوسط", hard:"صعب"};

  var S={branch:null, diff:null, queue:[], idx:0, score:0, correct:0,
         answered:false, failed:false, win:false, lives:{}};

  function show(id){
    if(id!=="game"){ stopSpeech(); }
    var screens=document.querySelectorAll(".screen");
    for(var i=0;i<screens.length;i++){ screens[i].classList.remove("is-active"); }
    $("screen-"+id).classList.add("is-active");
    if(id==="start" || id==="ach"){ renderStats(); }
    if(id==="ach"){ renderBadges(); }
    syncVol();
    window.scrollTo(0,0);
  }

  function renderStats(){
    $("st-total").textContent=ar(ST.total);
    $("st-best").textContent=ar(ST.best);
    $("st-rounds").textContent=ar(ST.rounds);
    $("ach-total").textContent=ar(ST.total);
    $("ach-best").textContent=ar(ST.best);
    $("ach-rounds").textContent=ar(ST.rounds);
    $("rs-total").textContent=ar(ST.total);
    $("rs-best").textContent=ar(ST.best);
  }

  // ---------- الشارات ----------
  var BADGES=[
    {id:"first", ic:"★", t:"أول جولة", d:"لعبت أول جولة", on:function(s){ return s.rounds>=1; }},
    {id:"win", ic:"✦", t:"بطل جولة", d:"وصلت لآخر سؤال", on:function(s){ return s.wins>=1; }},
    {id:"k5", ic:"◆", t:"٥٠٠٠ نقطة", d:"مجموع نقاطك وصل ٥٠٠٠", on:function(s){ return s.total>=5000; }},
    {id:"r5", ic:"❖", t:"خمس جولات", d:"لعبت ٥ جولات", on:function(s){ return s.rounds>=5; }},
    {id:"k10", ic:"◆", t:"١٠٠٠٠ نقطة", d:"مجموع نقاطك وصل ١٠٠٠٠", on:function(s){ return s.total>=10000; }},
    {id:"r10", ic:"❖", t:"عشر جولات", d:"لعبت ١٠ جولات", on:function(s){ return s.rounds>=10; }},
    {id:"k20", ic:"◆", t:"٢٠٠٠٠ نقطة", d:"مجموع نقاطك وصل ٢٠٠٠٠", on:function(s){ return s.total>=20000; }},
    {id:"k50", ic:"♛", t:"٥٠٠٠٠ نقطة", d:"مجموع نقاطك وصل ٥٠٠٠٠", on:function(s){ return s.total>=50000; }}
  ];
  function renderBadges(){
    var box=$("badges"); box.innerHTML="";
    var got=0;
    for(var i=0;i<BADGES.length;i++){
      var b=BADGES[i], earned=b.on(ST);
      if(earned){ got++; }
      var row=document.createElement("div");
      row.className="badge"+(earned?" on":"");
      var ic=document.createElement("span"); ic.className="b-ic"; ic.textContent=earned?b.ic:"•";
      var tx=document.createElement("span"); tx.className="b-tx";
      var st=document.createElement("strong"); st.textContent=b.t;
      var sd=document.createElement("small"); sd.textContent=b.d;
      tx.appendChild(st); tx.appendChild(sd);
      row.appendChild(ic); row.appendChild(tx);
      box.appendChild(row);
    }
    $("ach-count").textContent="خدت "+ar(got)+" من "+ar(BADGES.length)+" شارة";
  }

  // ---------- إشعار النقط ----------
  function maybeMilestone(){
    var crossed=[];
    for(var i=0;i<MILESTONES.length;i++){
      var m=MILESTONES[i];
      if(ST.total>=m && ST.shown.indexOf(m)===-1){ crossed.push(m); }
    }
    if(!crossed.length){ return; }
    for(var k=0;k<crossed.length;k++){ ST.shown.push(crossed[k]); }
    saveST();
    openMilestone(crossed[crossed.length-1]);
  }
  function openMilestone(m){
    $("ms-icon").textContent="★";
    $("ms-title").textContent="مبروك يا بطل";
    $("ms-text").textContent="مجموع نقاطك وصل "+ar(m)+" نقطة. ابعت للمستر عشان يبعتلك هديتك.";
    $("ms-name").value=ST.name||"";
    $("ms-error").hidden=true;
    $("milestone").hidden=false;
  }
  $("ms-close").addEventListener("click", function(){ $("milestone").hidden=true; });
  $("ms-send").addEventListener("click", function(){
    var nm=($("ms-name").value||"").trim();
    if(!nm){ $("ms-error").hidden=false; $("ms-name").focus(); return; }
    ST.name=nm; saveST();
    var msg="السلام عليكم يا مستر مصطفى،\nأنا "+nm+" من تطبيق «تحدي العربية».\nمجموع نقاطي: "+ST.total+" نقطة.\nجولة النهاردة: "+S.score+" نقطة.";
    var url="https://wa.me/"+TEACHER_WA+"?text="+encodeURIComponent(msg);
    window.open(url, "_blank");
    $("milestone").hidden=true;
  });

  // ---------- البداية ----------
  $("btn-start").addEventListener("click", function(){ show("level"); });
  $("btn-ach-start").addEventListener("click", function(){ show("ach"); });
  $("btn-ach-result").addEventListener("click", function(){ show("ach"); });

  var backs=document.querySelectorAll("[data-back]");
  for(var b=0;b<backs.length;b++){
    backs[b].addEventListener("click", function(){
      var t=this.getAttribute("data-back");
      show(t==="level" ? "level" : "start");
    });
  }

  var branchBtns=document.querySelectorAll("[data-branch]");
  for(var i=0;i<branchBtns.length;i++){
    branchBtns[i].addEventListener("click", function(){
      S.branch=this.getAttribute("data-branch");
      $("diff-title").textContent=BRANCH_NAME[S.branch]+" — اختر الصعوبة";
      show("diff");
    });
  }

  var diffBtns=document.querySelectorAll("[data-diff]");
  for(var j=0;j<diffBtns.length;j++){
    diffBtns[j].addEventListener("click", function(){
      S.diff=this.getAttribute("data-diff");
      startRound();
    });
  }

  // ---------- الجولة ----------
  function qid(q){
    var s=q.q, h=0;
    for(var i=0;i<s.length;i++){ h=(h*31 + s.charCodeAt(i))|0; }
    return (h>>>0).toString(36);
  }
  function pickFresh(pool){
    var played={};
    for(var i=0;i<ST.played.length;i++){ played[ST.played[i]]=true; }
    var fresh=pool.filter(function(q){ return !played[qid(q)]; });
    if(fresh.length>=ROUND){
      return {list: shuffle(fresh.slice()).slice(0,ROUND), reset:false};
    }
    var poolIds=pool.map(qid);
    var freshIds={};
    for(var f=0;f<fresh.length;f++){ freshIds[qid(fresh[f])]=true; }
    ST.played=ST.played.filter(function(id){ return poolIds.indexOf(id)===-1; });
    var again=pool.filter(function(q){ return !freshIds[qid(q)]; });
    var need=ROUND-fresh.length;
    var fill=shuffle(again.slice()).slice(0,need);
    return {list: shuffle(fresh.concat(fill)), reset:true};
  }

  function startRound(){
    var pool=BANK[S.branch].filter(function(q){ return q.d===S.diff; });
    if(pool.length<ROUND){ pool=BANK[S.branch].slice(); }
    var picked=pickFresh(pool);
    for(var pi=0;pi<picked.list.length;pi++){
      var id=qid(picked.list[pi]);
      if(ST.played.indexOf(id)===-1){ ST.played.push(id); }
    }
    if(ST.played.length>600){ ST.played=ST.played.slice(-600); }
    saveST();
    S.queue=picked.list.map(function(q){
      var order=shuffle([0,1,2,3]);
      return {q:q.q, o:order.map(function(k){ return q.o[k]; }), a:order.indexOf(q.a), e:q.e};
    });
    S.idx=0; S.score=0; S.correct=0; S.failed=false; S.win=false;
    S.lives={fifty:false, friend:false, audience:false};
    resetLifelines();
    show("game");
    renderQuestion();
  }

  function resetLifelines(){
    var ls=document.querySelectorAll(".life");
    for(var k=0;k<ls.length;k++){ ls[k].disabled=false; }
    var h=document.querySelector(".friend-hint"); if(h){ h.parentNode.removeChild(h); }
  }

  function renderQuestion(){
    S.answered=false;
    var item=S.queue[S.idx];
    $("hud-q").textContent=ar(S.idx+1)+" من "+ar(ROUND);
    $("hud-score").textContent=ar(S.score);
    $("q-value").textContent="قيمة السؤال: "+ar(LADDER[S.idx])+" نقطة";
    $("progress-fill").style.width=((S.idx)/ROUND*100)+"%";
    $("q-text").textContent=item.q;

    var box=$("options"); box.innerHTML="";
    for(var o=0;o<item.o.length;o++){
      (function(k){
        var btn=document.createElement("button");
        btn.className="opt"; btn.setAttribute("data-i",k); btn.type="button";
        var badge=document.createElement("span"); badge.className="badge"; badge.textContent=LETTERS[k];
        var txt=document.createElement("span"); txt.className="opt-text"; txt.textContent=item.o[k];
        btn.appendChild(badge); btn.appendChild(txt);
        btn.addEventListener("click", function(){ answer(k); });
        box.appendChild(btn);
      })(o);
    }
    $("feedback").hidden=true;
    $("fb-head").textContent=""; $("fb-explain").textContent="";
    var h=document.querySelector(".friend-hint"); if(h){ h.parentNode.removeChild(h); }
    $("btn-next").textContent="السؤال التالي";
    if(!ST.ttsMuted && hasArabicVoice()){ speakQuestion(); }
  }

  function answer(k){
    if(S.answered){ return; }
    S.answered=true;
    stopSpeech();
    var item=S.queue[S.idx];
    var btns=$("options").querySelectorAll(".opt");
    for(var i=0;i<btns.length;i++){
      btns[i].disabled=true;
      var bi=+btns[i].getAttribute("data-i");
      if(bi===item.a){ btns[i].classList.add("correct"); }
      if(bi===k && k!==item.a){ btns[i].classList.add("wrong"); }
    }
    var ok=(k===item.a);
    if(ok){
      S.score+=LADDER[S.idx]; S.correct++;
      if(S.idx===ROUND-1){ S.win=true; }
    } else { S.failed=true; }
    $("hud-score").textContent=ar(S.score);
    $("progress-fill").style.width=(((S.idx+1)/ROUND)*100)+"%";

    var head=$("fb-head");
    head.textContent=ok ? "إجابة صحيحة" : "إجابة غير صحيحة";
    head.className="fb-head "+(ok?"ok":"no");
    $("fb-explain").textContent=item.e;
    $("btn-next").textContent=(ok && S.idx<ROUND-1) ? "السؤال التالي" : "النتيجة";
    $("feedback").hidden=false;
    try{ $("feedback").scrollIntoView({behavior:"smooth", block:"nearest"}); }catch(e){}
  }

  $("btn-next").addEventListener("click", function(){
    if(S.failed || S.idx===ROUND-1){ finish(S.win); return; }
    S.idx++; renderQuestion();
  });

  var lifeBtns=document.querySelectorAll(".life");
  for(var L=0;L<lifeBtns.length;L++){
    lifeBtns[L].addEventListener("click", function(){
      if(S.answered){ return; }
      var kind=this.getAttribute("data-life");
      if(S.lives[kind]){ return; }
      S.lives[kind]=true; this.disabled=true;
      var item=S.queue[S.idx];
      if(kind==="audience"){ showAudience(item); return; }
      var btns=$("options").querySelectorAll(".opt");
      var wrongs=[];
      for(var i=0;i<btns.length;i++){ if(+btns[i].getAttribute("data-i")!==item.a){ wrongs.push(btns[i]); } }
      shuffle(wrongs);
      for(var w=0;w<2 && w<wrongs.length;w++){ wrongs[w].disabled=true; wrongs[w].classList.add("dim"); }
      if(kind==="friend"){
        var h=document.createElement("p");
        h.className="friend-hint";
        h.textContent="صاحبك بيقولك: "+firstClause(item.e);
        $("lifelines").parentNode.insertBefore(h,$("feedback"));
      }
    });
  }

  function firstClause(t){
    var cut=t.search(/[،؛:.]/);
    var s2=(cut>12) ? t.slice(0,cut) : t;
    if(s2.length>95){ s2=s2.slice(0,95)+"…"; }
    return s2;
  }

  function showAudience(item){
    var btns=$("options").querySelectorAll(".opt");
    var correctPct=45+Math.floor(Math.random()*35);
    var rest=100-correctPct;
    var a1=Math.max(3, Math.round(rest*0.45));
    var a2=Math.max(3, Math.round((rest-a1)*0.55));
    var a3=rest-a1-a2;
    if(a3<1){ a3=1; a2=Math.max(1,a2-1); }
    var share=[a1,a2,a3]; shuffle(share);
    var s=0, vals=[];
    for(var j=0;j<btns.length;j++){
      var isC=(+btns[j].getAttribute("data-i")===item.a);
      vals[j]=isC ? correctPct : share[s++];
    }
    for(var k=0;k<btns.length;k++){
      var bar=document.createElement("span"); bar.className="aud-bar";
      var fill=document.createElement("i"); fill.style.width=vals[k]+"%";
      bar.appendChild(fill); btns[k].appendChild(bar);
      var pct=document.createElement("span"); pct.className="aud-pct"; pct.textContent=ar(vals[k])+"٪";
      btns[k].appendChild(pct);
    }
  }

  $("btn-quit").addEventListener("click", function(){ finish(false); });

  function finish(win){
    stopSpeech();
    $("progress-fill").style.width="100%";
    ST.total += S.score;
    ST.rounds += 1;
    if(win){ ST.wins += 1; }
    if(S.score>ST.best){ ST.best=S.score; }
    saveST();

    var icon=$("result-icon"), title=$("result-title"), sub=$("result-sub");
    if(win){
      icon.textContent="★"; icon.className="trophy";
      title.textContent="فوز"; title.className="";
      sub.textContent="أتممت جولة "+BRANCH_NAME[S.branch]+" — مستوى "+DIFF_NAME[S.diff];
    } else {
      icon.textContent="✦"; icon.className="trophy lose";
      title.textContent="انتهت الجولة"; title.className="lose";
      sub.textContent="وصلت إلى السؤال "+ar(S.idx+1)+" من "+ar(ROUND);
    }
    $("result-score").textContent=ar(S.score);
    var answeredCount=S.answered ? S.idx+1 : S.idx;
    $("result-stats").textContent="إجابات صحيحة: "+ar(S.correct)+" من "+ar(answeredCount);
    show("result");
    renderStats();
    maybeMilestone();
  }

  $("btn-again").addEventListener("click", startRound);
  $("btn-home").addEventListener("click", function(){ show("start"); });

  renderStats();

  if("serviceWorker" in navigator){
    var hadController=!!navigator.serviceWorker.controller;
    var reloadedOnce=false;
    navigator.serviceWorker.addEventListener("controllerchange", function(){
      if(hadController && !reloadedOnce){ reloadedOnce=true; location.reload(); }
    });
    window.addEventListener("load", function(){
      navigator.serviceWorker.register("sw.js").catch(function(){});
    });
  }
})();

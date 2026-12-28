(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function el(n, a){ var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

  function globe(){
    var g = document.getElementById('globeDots'), arcs = document.getElementById('globeArcs');
    if (!g) return; var r = rng(7), cx = 400, cy = 400, R = 300, i, j;
    var centers = [];
    for (i = 0; i < 22; i++){
      var lat = Math.asin(r() * 2 - 1), lon = (r() * 2 - 1) * 1.35;
      centers.push([cx + R * Math.cos(lat) * Math.sin(lon), cy - R * Math.sin(lat), lon]);
    }
    centers.forEach(function(c){
      if (Math.cos(c[2]) < 0.05) return;
      var n = 4 + Math.floor(r() * 11);
      for (j = 0; j < n; j++){
        var a = r() * Math.PI * 2, d = r() * 26;
        g.appendChild(el('circle', { cx: (c[0] + Math.cos(a) * d).toFixed(1), cy: (c[1] + Math.sin(a) * d).toFixed(1),
          r: (0.8 + r() * 2.1).toFixed(2), fill: '#dcecff', opacity: (0.45 + r() * 0.55).toFixed(2) }));
      }
    });
    var live = centers.filter(function(c){ return Math.cos(c[2]) > 0.1; });
    for (i = 0; i < 7 && live.length > 2; i++){
      var a1 = live[Math.floor(r() * live.length)], a2 = live[Math.floor(r() * live.length)];
      if (a1 === a2) continue;
      var mx = (a1[0] + a2[0]) / 2, my = (a1[1] + a2[1]) / 2;
      var dx = mx - cx, dy = my - cy, len = Math.hypot(dx, dy) || 1;
      var cxp = mx + dx / len * 70, cyp = my + dy / len * 70;
      arcs.appendChild(el('path', { d: 'M' + a1[0].toFixed(1) + ' ' + a1[1].toFixed(1) + ' Q' + cxp.toFixed(1) + ' ' + cyp.toFixed(1) + ' ' + a2[0].toFixed(1) + ' ' + a2[1].toFixed(1),
        'stroke-opacity': (0.12 + r() * 0.25).toFixed(2) }));
    }
  }

  function stars(){
    var g = document.getElementById('stars'), c = document.getElementById('constel');
    if (!g) return; var r = rng(19), i;
    for (i = 0; i < 170; i++){
      g.appendChild(el('circle', { cx: (r() * 800).toFixed(1), cy: (r() * 800).toFixed(1),
        r: (0.4 + r() * 1.5).toFixed(2), fill: '#efeaff', opacity: (0.15 + r() * 0.65).toFixed(2) }));
    }
    var pts = [[120,170],[230,110],[330,175],[420,95],[520,150],[610,240],[545,330],[400,300],[250,330]];
    var d = pts.map(function(p, k){ return (k ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' ');
    c.appendChild(el('path', { d: d, 'stroke-width': 1 }));
    pts.forEach(function(p){ c.appendChild(el('circle', { cx: p[0], cy: p[1], r: 2.6, fill: '#d9ccff', stroke: 'none' })); });
  }

  function net(){
    var g = document.getElementById('netDots'), l = document.getElementById('netLines');
    if (!g) return; var r = rng(31), pts = [], i, j;
    for (i = 0; i < 26; i++) pts.push([60 + r() * 680, 60 + r() * 680]);
    pts.forEach(function(p){ g.appendChild(el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: (1 + r() * 1.6).toFixed(2), opacity: (0.2 + r() * 0.5).toFixed(2) })); });
    for (i = 0; i < pts.length; i++) for (j = i + 1; j < pts.length; j++){
      var d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 150) l.appendChild(el('line', { x1: pts[i][0].toFixed(1), y1: pts[i][1].toFixed(1), x2: pts[j][0].toFixed(1), y2: pts[j][1].toFixed(1) }));
    }
  }

  function reveals(){
    var items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { items.forEach(function(n){ n.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function(n, i){ n.style.transitionDelay = (Math.min(i % 6, 5) * 70) + 'ms'; io.observe(n); });
  }

  function scenes(){
    var secs = [].slice.call(document.querySelectorAll('.scene'));
    var links = [].slice.call(document.querySelectorAll('.dock a'));
    var bar = document.querySelector('.progress span');
    var active = '';
    function setScene(id){
      if (id === active) return; active = id;
      var sec = document.getElementById(id);
      document.body.setAttribute('data-scene', (sec && sec.dataset.palette) || id);
      links.forEach(function(a){ a.classList.toggle('on', a.getAttribute('data-for') === id || (id === 'desk' && a.getAttribute('data-for') === 'awards')); });
    }
    function onScroll(){
      var vh = window.innerHeight, best = secs[0], bestD = 1e9, i, r, d;
      for (i = 0; i < secs.length; i++){
        r = secs[i].getBoundingClientRect();
        d = Math.abs(r.top + r.height / 2 - vh / 2);
        if (r.bottom > vh * 0.25 && r.top < vh * 0.75 && d < bestD){ bestD = d; best = secs[i]; }
      }
      if (best) setScene(best.id);
      var doc = document.documentElement;
      var p = doc.scrollTop / Math.max(1, doc.scrollHeight - vh);
      if (bar) bar.style.width = (p * 100).toFixed(2) + '%';
      if (!reduce){
        var arts = document.querySelectorAll('.art');
        for (i = 0; i < arts.length; i++){
          r = arts[i].parentElement.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) continue;
          var off = (r.top + r.height / 2 - vh / 2) * -0.05;
          arts[i].style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
        }
      }
    }
    var tick = false;
    window.addEventListener('scroll', function(){ if (!tick){ tick = true; requestAnimationFrame(function(){ tick = false; onScroll(); }); } }, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }

  var y = document.getElementById('yr'); if (y) y.textContent = new Date().getFullYear();
  globe(); stars(); net(); reveals(); scenes();
})();

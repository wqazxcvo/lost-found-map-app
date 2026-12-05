// 앱 안 작은 웹 창에서 여는 카카오 지도 페이지예요.
// 앱 → 지도: window.setData({ pins, fitKey, center, level, interactive, pickable, pick, me })
//   pick: 빨간 핀(고른 곳), me: 파란 점(내 위치)
// 지도 → 앱: { type: 'ready' | 'error' | 'tap' | 'pick' }

export function mapHtml(key) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
html,body,#map{margin:0;padding:0;width:100%;height:100%;font-family:-apple-system,'Noto Sans KR',sans-serif;-webkit-tap-highlight-color:transparent}
#err{display:none;position:absolute;inset:0;align-items:center;justify-content:center;color:#8b8e99;font-size:14px;background:#eef0f4}
button{font:inherit;border:0;background:none;padding:0;cursor:pointer}
.pin{display:flex;flex-direction:column;align-items:center}
.bub{display:flex;align-items:center;gap:6px;height:32px;padding:0 12px 0 5px;border-radius:999px;background:#6a4ce0;color:#fff;box-shadow:0 4px 12px rgba(74,50,170,.35);white-space:nowrap;font-size:13px;font-weight:700}
.cnt{min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:999px;background:#fff;color:#6a4ce0;display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:800}
.tail{width:10px;height:10px;background:#6a4ce0;transform:rotate(45deg);margin-top:-6px;border-radius:0 0 2px 0}
.pin.empty .bub{background:#fff;color:#4a4c57;padding:0 12px;box-shadow:0 2px 8px rgba(20,20,40,.15);font-weight:600}
.pin.empty .cnt{display:none}.pin.empty .tail{background:#fff}
.pin.sel .bub{background:#17171c;color:#fff}.pin.sel .cnt{color:#17171c}.pin.sel .tail{background:#17171c}
.dot{width:18px;height:18px;border-radius:50%;background:#f39c12;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)}
.dot.sel{background:#17171c}
.here{display:flex;flex-direction:column;align-items:center}
.here .head{width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#e74c3c;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center}
.here .head i{width:9px;height:9px;border-radius:50%;background:#fff}
.me{width:16px;height:16px;border-radius:50%;background:#1e88e5;border:3px solid #fff;box-shadow:0 0 0 8px rgba(30,136,229,.22),0 2px 6px rgba(0,0,0,.3)}
</style></head><body><div id="map"></div><div id="err">지도를 불러오지 못했어요</div>
<script>
function post(m){m=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else parent.postMessage('kmap:'+m,'*');}
var map=null,state=null,overlays=[],here=null,me=null,lastFit=null,zoomCtl=null;
window.setData=function(s){state=s;if(map)draw();};
window.addEventListener('message',function(e){if(typeof e.data==='string'&&e.data.indexOf('kmapset:')===0)window.setData(JSON.parse(e.data.slice(8)));});
function node(html){var d=document.createElement('div');d.innerHTML=html;return d.firstChild;}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function draw(){
  var s=state;
  overlays.forEach(function(o){o.setMap(null);});overlays=[];
  map.setDraggable(!!s.interactive);map.setZoomable(!!s.interactive);
  if(s.interactive&&!zoomCtl){zoomCtl=new kakao.maps.ZoomControl();map.addControl(zoomCtl,kakao.maps.ControlPosition.RIGHT);}
  (s.pins||[]).forEach(function(p){
    var el=p.kind==='dot'?node('<button class="dot'+(p.selected?' sel':'')+'" aria-label="'+esc(p.label)+'"></button>')
      :node('<button class="pin'+(p.count?'':' empty')+(p.selected?' sel':'')+'"><span class="bub"><b class="cnt">'+(p.count||'')+'</b><span>'+esc(p.label)+'</span></span><span class="tail"></span></button>');
    if(p.tap)el.addEventListener('click',function(ev){ev.stopPropagation();post({type:'tap',id:p.id});});
    var o=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(p.lat,p.lng),content:el,yAnchor:p.kind==='dot'?0.5:1,clickable:true});
    o.setMap(map);overlays.push(o);
  });
  if(me){me.setMap(null);me=null;}
  if(s.me){me=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(s.me.lat,s.me.lng),content:node('<div class="me"></div>'),yAnchor:0.5,zIndex:3});me.setMap(map);}
  if(here){here.setMap(null);here=null;}
  if(s.pick){here=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(s.pick.lat,s.pick.lng),content:node('<div class="here"><div class="head"><i></i></div></div>'),yAnchor:1.05,zIndex:4});here.setMap(map);}
  if(s.fitKey!==lastFit){
    lastFit=s.fitKey;
    if(s.center){map.setLevel(s.level||3);map.setCenter(new kakao.maps.LatLng(s.center.lat,s.center.lng));}
    else if(s.pins&&s.pins.length){var b=new kakao.maps.LatLngBounds();s.pins.forEach(function(p){b.extend(new kakao.maps.LatLng(p.lat,p.lng));});map.setBounds(b,60,90,30,50);}
  }
}
function start(){
  if(!window.kakao||!kakao.maps){document.getElementById('err').style.display='flex';post({type:'error'});return;}
  kakao.maps.load(function(){
    map=new kakao.maps.Map(document.getElementById('map'),{center:new kakao.maps.LatLng(36.1032,129.388),level:3});
    kakao.maps.event.addListener(map,'click',function(e){if(state&&state.pickable){var l=e.latLng;post({type:'pick',lat:l.getLat(),lng:l.getLng()});}});
    // 화면 크기가 바뀌면(숨겼다 다시 보일 때 등) 다시 맞춰요
    window.addEventListener('resize',function(){if(!document.body.clientWidth)return;map.relayout();});
    post({type:'ready'});if(state)draw();
  });
}
</script>
<script src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&autoload=false" onload="start()" onerror="start()"></script>
</body></html>`;
}

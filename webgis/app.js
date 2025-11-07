// ===== Active tab =====

(function setActiveTab(){

  const path = location.pathname.split('/').pop() || 'index.html';

  document.querySelectorAll('#top-tabs .tab').forEach(li=>{

    const a = li.querySelector('a');

    if (path.endsWith(a.getAttribute('href'))) li.classList.add('active');

    else li.classList.remove('active');

  });

})();



// ===== Map & Base =====

const mapCenter = [16.744, 100.191];

const map = L.map('map').setView(mapCenter, 12);

map.doubleClickZoom.disable();



const baseGoogle = L.tileLayer('https://mt1.google.com/vt/lyrs=r&x={x}&y={y}&z={z}', { maxZoom: 18 });

const baseOSM    = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 });

const baseEsriImg= L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18 }).addTo(map);


const baseEsriSt = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18 });

const baseStadia = L.tileLayer('https://tiles.stadiamaps.com/tiles/stamen_toner/{z}/{x}/{y}{r}.{ext}', { maxZoom: 20, ext: 'png' });

const baseTopo   = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17 });







// ===== Layers =====

const layers = {
  amphoes: null,
  tambons: null,
  rainfall: L.featureGroup(),
  waterlevel: L.featureGroup(),
  trash: L.featureGroup(),
  restaurants: null,
  roadsWms: null,
  sample: L.marker([16.746000448242338, 100.19590172295345]).bindPopup('คณะเกษตรศาสตร์ฯ มหาวิทยาลัยนเรศวร')
};





// ===== Amphoe (ampplk.geojson) =====

function getColor(area) {
  return area > 1600000000 ? '#F51D07' :
         area > 1200000000 ? '#E67E22' :
         area > 800000000  ? '#F1C40F' :
         area > 400000000  ? '#2ECC71' :
         area > 200000000  ? '#5DADE2' :
         area > 100000000  ? '#A569BD' :
         area > 50000000   ? '#D2B4DE' : '#F9E79F';

}

function amphoeStyle(f){ const a = f.properties?.area || 0; return { fillColor:getColor(a), weight:1.5, color:'#fff', dashArray:'3', fillOpacity:.7 }; }
const info = L.control({ position:'topleft' });
info.onAdd = function(){ this._div = L.DomUtil.create('div','info'); this.update(); return this._div; };
info.update = function (props) {
  this._div.innerHTML = '<h4>ขอบเขตอำเภอ จังหวัดพิษณุโลก</h4>' + (props ? `<b><center>${props.amphoe_t||'-'}</center></b>` : 'เลื่อน/คลิกเพื่อดูรายละเอียด');

};

info.addTo(map);



function onEachAmphoe(f, layer){
  const p = f.properties || {};
  layer.bindPopup([
    `<b>อำเภอ:</b> ${p.amphoe_t||'-'}`,
    `<b>อังกฤษ:</b> ${p.amphoe_e||'-'}`,
    `<b>จังหวัด:</b> ${p.prov_nam_t||'-'}`,
    p.area ? `<b>พื้นที่:</b> ${(p.area/1_000_000).toFixed(2)} ตร.กม.` : ''
  ].filter(Boolean).join('<br/>'));

  layer.on({
    mouseover:e=>{ e.target.setStyle({ weight:3, dashArray:'', fillOpacity:.9 }); info.update(e.target.feature.properties); },
    mouseout: e=>{ try{ layers.amphoes?.resetStyle(e.target); }catch{} info.update(); },
    click:   e=> map.fitBounds(e.target.getBounds())
  });

}



try{

  if (L?.GeoJSON?.AJAX){

    layers.amphoes = new L.GeoJSON.AJAX('ampplk.geojson',{ style:amphoeStyle, onEachFeature:onEachAmphoe });

  }

}catch(err){ console.warn('โหลด ampplk.geojson ไม่สำเร็จ:', err); }



const amphoeLegend = L.control({ position:'bottomright' });

amphoeLegend.onAdd = function(){

  const div = L.DomUtil.create('div','info legend');

  const g = [5e7,1e8,2e8,4e8,8e8,1.2e9,1.6e9];

  for (let i=0;i<g.length;i++){ div.innerHTML += `<i style="background:${getColor(g[i]+1)}"></i> ${g[i].toLocaleString()}${g[i+1]?` – ${g[i+1].toLocaleString()}`:'+'}<br>`; }

  return div;

};





// ===== Rainfall =====

function getRainColor(r){ return r>=90?'#08306b': r>=35?'#2171b5': r>=10?'#6baed6': r>=.1?'#c6dbef':'#f7fbff'; }

function rainIcon(r){

  const c=getRainColor(r), s=18+(r||0)*.45;

  return L.divIcon({className:'custom-icon',

    html:`<div class="rainfall-icon" style="background:${c};width:${s}px;height:${s}px;line-height:${s}px;font-size:${Math.max(11,s/3)}px;">${r?r.toFixed(1):'-'}</div>`,

    iconSize:[s,s], iconAnchor:[s/2,s/2], popupAnchor:[0,-s/2]});

}

function rainPopup(it){

  const st=it.station?.tele_station_name?.th||'-';

  const v=it.rain_24h?`${it.rain_24h.toFixed(1)} มม.`:'ไม่มีข้อมูล';

  const ag=it.agency?.agency_name?.th||'-';

  return `<div><h4 style="margin:0 0 4px 0">${st}</h4><div><b>ปริมาณน้ำฝน:</b> ${v}</div><div><b>หน่วยงาน:</b> ${ag}</div></div>`;

}

const rainfallLegend = L.control({ position:'bottomright' });

rainfallLegend.onAdd = function(){

  const div=L.DomUtil.create('div','info legend');

  div.innerHTML='<h4>ปริมาณน้ำฝน 24 ชม.</h4>';

  const gr=[0.1,10,35,90], lb=['0.1–9.9','10–34.9','35–89.9','≥90'];

  gr.forEach((g,i)=> div.innerHTML += `<i style="background:${getRainColor(g)}"></i> ${lb[i]} มม.<br>`);

  return div;

};

fetch('https://api-v3.thaiwater.net/api/v1/thaiwater30/public/rain_24h')

  .then(r=>r.json()).then(d=>{

    if(d.result==='OK' && d.data){

      d.data.forEach(it=>{

        const lat=it.station?.tele_station_lat, lon=it.station?.tele_station_long;

        if(lat && lon) layers.rainfall.addLayer(L.marker([lat,lon],{icon:rainIcon(it.rain_24h)}).bindPopup(rainPopup(it)));

      });

    }

  }).catch(()=>console.log('โหลดน้ำฝนไม่สำเร็จ'));



// ===== Water level =====

function wColor(lv){ return (+lv===5)?'#dc3545':(+lv===4)?'#ffc107':(+lv===3)?'#28a745':'#6c757d'; }

function wText(lv){ return (+lv===5)?'วิกฤต':(+lv===4)?'เฝ้าระวัง':(+lv===3)?'ปกติ':'ไม่ทราบ'; }

function wPopup(d){

  const st=d.station?.tele_station_name?.th||'-';

  const wl=d.waterlevel_msl?`${parseFloat(d.waterlevel_msl).toFixed(2)} ม.รทก.`:'ไม่มีข้อมูล';

  const river=d.river_name||'-'; const ag=d.agency?.agency_name?.th||'-';

  const status=wText(d.situation_level); const bg=wColor(d.situation_level);

  return `<div><h4 style="margin:0 0 4px 0">${st}</h4>

          <div><b>สถานะ:</b> <span style="background:${bg};color:#fff;border-radius:4px;padding:2px 6px">${status}</span></div>

          <div><b>ระดับน้ำ:</b> ${wl}</div><div><b>แม่น้ำ:</b> ${river}</div><div><b>หน่วยงาน:</b> ${ag}</div></div>`;

}

const waterLegend = L.control({ position:'bottomleft' });

waterLegend.onAdd = function(){

  const div=L.DomUtil.create('div','info legend');

  div.innerHTML='<h4>ระดับน้ำ</h4>';

  [[5,'วิกฤต'],[4,'เฝ้าระวัง'],[3,'ปกติ'],[0,'ไม่ทราบ']].forEach(([lv,lb])=> div.innerHTML += `<i style="background:${wColor(lv)}"></i> ${lb}<br>`);

  return div;

};

fetch('https://api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_load')
  .then(r=>r.json()).then(d=>{
    if(d?.waterlevel_data?.result==='OK'){
      d.waterlevel_data.data.forEach(it=>{
        const lat=it.station?.tele_station_lat, lon=it.station?.tele_station_long;
        if(lat && lon){
          const ic=L.divIcon({className:'custom-icon',
            html:`<div class="rainfall-icon" style="background:${wColor(it.situation_level)};width:46px;height:46px;line-height:46px;font-size:14px">
            ${it.waterlevel_msl?parseFloat(it.waterlevel_msl).toFixed(2):'-'}</div>`,
            iconSize:[46,46], iconAnchor:[23,23], popupAnchor:[0,-23]});
          layers.waterlevel.addLayer(L.marker([lat,lon],{icon:ic}).bindPopup(wPopup(it)));

        }

      });

    }

  }).catch(()=>console.log('โหลดระดับน้ำไม่สำเร็จ'));



// ===== Trash CSV =====

const TRASH_CSV_URL = 'phitsanulok_waste_points_50.csv';

const trash = { raw:[], filtered:[], filters:{ search:'', districts:new Set(), types:new Set(), status:new Set() } };



function normalizeTrashRow(o){

  const g = (keys)=>{ for(const k of keys){ if(o[k]!=null) return String(o[k]).trim(); } return ''; };

  return {

    name: g(['name','ชื่อ','สถานที่']),

    district: g(['district','อำเภอ']),

    subdistrict: g(['subdistrict','ตำบล']),

    type: g(['type','ประเภท']),

    status: g(['status','สถานะ']),

    owner: g(['owner','หน่วยงาน']),

    note: g(['note','notes','หมายเหตุ']),

    lat: parseFloat(g(['lat','latitude','ละติจูด'])),

    lon: parseFloat(g(['lon','lng','longitude','ลองจิจูด']))

  };

}

function buildTrashPopup(p){

  return `<div style="min-width:220px">

    <div style="font-weight:700;font-size:15px;margin-bottom:6px">${p.name||'-'}</div>

    <div><b>อำเภอ:</b> ${p.district||'-'}</div>

    <div><b>ตำบล:</b> ${p.subdistrict||'-'}</div>

    <div><b>ประเภท:</b> ${p.type||'-'}</div>

    <div><b>สถานะ:</b> ${p.status||'-'}</div>

    ${p.owner?`<div><b>หน่วยงาน:</b> ${p.owner}</div>`:''}

    ${p.note?`<div><b>หมายเหตุ:</b> ${p.note}</div>`:''}

    <div style="margin-top:6px;color:#666">${(p.lat||0).toFixed(6)}, ${(p.lon||0).toFixed(6)}</div>

  </div>`;

}

function renderTrash(rows, fit=false){

  layers.trash.clearLayers();

  const pts=[];

  rows.forEach(p=>{

    if (isNaN(p.lat)||isNaN(p.lon)) return;

    layers.trash.addLayer(L.marker([p.lat,p.lon]).bindPopup(buildTrashPopup(p)));

    pts.push([p.lat,p.lon]);

  });

  const cEl=document.getElementById('trash-count'); if(cEl) cEl.textContent=`${rows.length} จุด`;

  if (fit && pts.length && map.hasLayer(layers.trash)) map.fitBounds(layers.trash.getBounds(),{padding:[22,22]});

}

/**

 * ฟังก์ชันที่แก้ไขสำหรับการกรองจุดทิ้งขยะ

 */

function applyTrashFilter() {

    const s = (trash.filters.search || '').toLowerCase().trim(); // เพิ่ม .trim()

    const isSearchActive = s.length > 0;



    trash.filtered = trash.raw.filter(p => {

        // 1. การค้นหาข้อความ (Search Filter): ค้นหาใน name, note, owner, district, subdistrict

        const searchString = [

            p.name, 

            p.note, 

            p.owner, 

            p.district, 

            p.subdistrict

        ].map(item => String(item || '').toLowerCase()).join(' '); // จัดการค่าว่าง (null/undefined)



        const okS = !isSearchActive || searchString.includes(s);



        // 2. ตัวกรอง Checkbox (Filter by Selection)

        const okD = trash.filters.districts.size ? trash.filters.districts.has(p.district) : true;

        const okT = trash.filters.types.size ? trash.filters.types.has(p.type) : true;

        const okSt = trash.filters.status.size ? trash.filters.status.has(p.status) : true;



        return okS && okD && okT && okSt;

    });

    

    // ตรวจสอบข้อมูลที่กรอง

    console.log('Filtered Trash (Updated):', trash.filtered.length + ' points');

    

    renderTrash(trash.filtered, false); // fit=false เพื่อไม่ให้ซูมทุกครั้งที่กรอง

}



function loadTrashCSV(){

  Papa.parse(TRASH_CSV_URL,{

    download:true, header:true, skipEmptyLines:true,

    complete: (res)=>{

      trash.raw = res.data.map(normalizeTrashRow).filter(r=>!isNaN(r.lat)&&!isNaN(r.lon));

      trash.filtered = [...trash.raw];

      renderTrash(trash.filtered,true);

      fillChecks('f-districts', [...new Set(trash.raw.map(x=>x.district).filter(Boolean))].sort(), vals=>{ trash.filters.districts=new Set(vals); applyTrashFilter(); });

      fillChecks('f-types',     [...new Set(trash.raw.map(x=>x.type).filter(Boolean))].sort(),     vals=>{ trash.filters.types=new Set(vals);     applyTrashFilter(); });

      fillChecks('f-status',    [...new Set(trash.raw.map(x=>x.status).filter(Boolean))].sort(),   vals=>{ trash.filters.status=new Set(vals);    applyTrashFilter(); });

    },

    error: ()=> alert('โหลด CSV จุดทิ้งขยะไม่สำเร็จ (ตรวจ path: '+TRASH_CSV_URL+')')

  });

}

loadTrashCSV();



function fillChecks(containerId, options, onChange){

  const box = document.getElementById(containerId);

  box.innerHTML='';

  const selected = new Set();

  options.forEach(val=>{

    const id = Math.random().toString(36).slice(2,8);

    const row = document.createElement('label'); row.className='chk';

    row.innerHTML = `<input id="${id}" type="checkbox" value="${val}"> <span>${val}</span>`;

    const cb = row.querySelector('input');

    cb.addEventListener('change', ()=>{ cb.checked?selected.add(val):selected.delete(val); onChange([...selected]); });

    box.appendChild(row);

  });

}



// ===== Restaurants (JSON) =====

function ensureRestaurantsLayer(cb){
  if (layers.restaurants){ cb(); return; }
  fetch('phitsanulok_restaurants.json')
    .then(r=>r.json())
    .then(data=>{
      layers.restaurants = L.geoJSON(data,{
        onEachFeature:(f,layer)=>{
          const p=f.properties||{};
          layer.bindPopup(`<b>${p.name||'-'}</b><br>${p.address||'-'}<br>⭐ ${p.rating??'-'}`);
        },
        pointToLayer:(f,latlng)=>L.circleMarker(latlng,{radius:7,color:'#e85a70',fillColor:'#ffb3c1',fillOpacity:0.85})
      });

      cb();

    })

    .catch(()=>alert('โหลด JSON ร้านอาหารไม่สำเร็จ (ตรวจไฟล์ phitsanulok_restaurants.json)'));

}



// ===== Roads (WMS) =====

function ensureRoadsWms(){
  if (!layers.roadsWms){
    layers.roadsWms = L.tileLayer.wms('http://localhost:8080/geoserver/agi_students/wms?', {
      layers: 'agi_students:plk_roads', format: 'image/png', transparent: true, tiled: true
    });
  }

  return layers.roadsWms;

}



// ===== Overlay dropdown =====

const overlayDefs = [
  { key:'sample',     label:'จุด',                   get:()=>layers.sample },
  { key:'amphoes',    label:'ขอบเขตอำเภอ (GeoJSON)',get:()=>layers.amphoes },
  { key:'rainfall',   label:'ปริมาณน้ำฝน 24 ชม.',   get:()=>layers.rainfall },
  { key:'waterlevel', label:'ระดับน้ำ',              get:()=>layers.waterlevel },
  { key:'trash',      label:'จุดทิ้งขยะ (CSV)',      get:()=>layers.trash },
  { key:'restaurants',label:'ร้านอาหาร (JSON)',      get:()=>layers.restaurants, ensure:ensureRestaurantsLayer },
  { key:'roadsWms',   label:'ถนน (WMS)',             get:()=>ensureRoadsWms() }

];



(function buildOverlayDropdown(){

  const list = document.getElementById('overlay-list');

  overlayDefs.forEach(def=>{

    const id = 'ov-' + Math.random().toString(36).slice(2,8);

    const row = document.createElement('label'); row.className='chk';

    row.innerHTML = `<input id="${id}" type="checkbox" value="${def.key}"> <span>${def.label}</span>`;

    const cb = row.querySelector('input');

    cb.addEventListener('change', ()=>{

      const addLayer = ()=>{

        const lyr = def.get(); if (!lyr) return;

        cb.checked ? (lyr.addTo ? lyr.addTo(map) : map.addLayer(lyr))

                   : (map.hasLayer(lyr) && map.removeLayer(lyr));

        updateLegends();

      };

      if (cb.checked && typeof def.ensure === 'function'){

        def.ensure(()=> addLayer());

      } else {

        addLayer();

      }

    });

    list.appendChild(row);

  });

  // เปิดเริ่มต้น: จุด

  const first = [...list.querySelectorAll('input')].find(i=> i.nextElementSibling.textContent.trim()==='จุด');

  if (first){ first.checked = true; first.dispatchEvent(new Event('change')); }

})();





function updateLegends(){

  const labels = [...document.querySelectorAll('#overlay-list input:checked')].map(i=> i.nextElementSibling.textContent.trim());

  const hasAmphoe = labels.includes('ขอบเขตอำเภอ (GeoJSON)');

  const hasRain   = labels.includes('ปริมาณน้ำฝน 24 ชม.');

  const hasWater  = labels.includes('ระดับน้ำ');

  if (hasAmphoe) amphoeLegend.addTo(map); else map.removeControl(amphoeLegend);

  if (hasRain)   rainfallLegend.addTo(map); else map.removeControl(rainfallLegend);

  if (hasWater)  waterLegend.addTo(map); else map.removeControl(waterLegend);

}



// ===== Dropdown UX =====

document.querySelectorAll('.dd').forEach(dd=>{
  const btn = dd.querySelector('.dd-toggle');
  const menu = dd.querySelector('.dd-menu');
  btn.addEventListener('click', e=>{
    e.stopPropagation();
    document.querySelectorAll('.dd').forEach(x=> x!==dd && x.classList.remove('open'));
    dd.classList.toggle('open');
    setTimeout(()=>{ try{ map.invalidateSize(); }catch(e){} }, 60);
  });

  ['click','pointerdown','input','change'].forEach(evt=> menu.addEventListener(evt, e=> e.stopPropagation()));

}); 

let closeTimer=null;
function closeAll(){ document.querySelectorAll('.dd').forEach(x=> x.classList.remove('open')); }
document.addEventListener('pointerdown', ()=>{ clearTimeout(closeTimer); closeTimer=setTimeout(closeAll,300); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeAll(); });



// ===== Base switch + reset =====

const baseSel=document.getElementById('base-select');
if (baseSel){
  baseSel.value='EsriImg';
  baseSel.addEventListener('change', ()=>{
    [baseGoogle, baseOSM, baseEsriImg, baseEsriSt, baseStadia, baseTopo].forEach(bl=>{ if(map.hasLayer(bl)) map.removeLayer(bl); });
    ({Google:baseGoogle, OSM:baseOSM, EsriImg:baseEsriImg, EsriSt:baseEsriSt, Stadia:baseStadia, Topo:baseTopo})[baseSel.value]?.addTo(map);
    setTimeout(()=> map.invalidateSize(), 60);
  });

}

document.getElementById('btn-reset-view')?.addEventListener('click', ()=> map.setView(mapCenter, 12));




/* ================= QR CODE MAKER (loaded on demand) ================= */
/* ---------- QR code maker ---------- */
CALC.qrPayload = function (st) {
  const e = s => String(s || '').replace(/([\\;,:"])/g, '\\$1');
  if (st.mode === 'wifi') return `WIFI:T:${st.sec};S:${e(st.ssid)};P:${e(st.pass)};${st.hidden ? 'H:true;' : ''};`;
  if (st.mode === 'contact') return `MECARD:N:${e(st.cname)};TEL:${e(st.tel)};EMAIL:${e(st.email)};;`;
  return st.text || '';
};
function qrSvg(text, ec = 'M') {
  if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, ec); q.addData(text); q.make(); const n = q.getModuleCount(), m = 4; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
tool({
  id: 'qr', name: 'QR code maker', group: 'Everyday', icon: '🔳',
  desc: 'Make QR codes for links, text, Wi-Fi logins and contact cards – works offline.',
  render(root) {
    const [st, save] = persisted('qr', { mode: 'text', text: 'https://', ssid: '', pass: '', sec: 'WPA', hidden: false, cname: '', tel: '', email: '' });
    const form = h('div'), res = out(); const changed = () => { save(); update(); };
    function drawForm() {
      clear(form).append(seg([['text', 'Link / text'], ['wifi', 'Wi-Fi'], ['contact', 'Contact']], st.mode, v => { st.mode = v; drawForm(); changed(); }),
        st.mode === 'wifi' ? grid(tf('Network name (SSID)', st, 'ssid', changed), tf('Password', st, 'pass', changed), sf('Security', st, 'sec', [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', 'None']], changed), cf('Hidden network', st, 'hidden', changed))
          : st.mode === 'contact' ? grid(tf('Name', st, 'cname', changed), tf('Phone', st, 'tel', changed, { type: 'tel' }), tf('Email', st, 'email', changed, { type: 'email' }))
            : (() => { const ta = h('textarea', { style: 'min-height:80px' }); ta.value = st.text; ta.addEventListener('input', () => { st.text = ta.value; changed(); }); return ta; })());
    }
    function update() {
      clear(res); const p = CALC.qrPayload(st); if (!p || p === 'https://') return;
      let svgText; try { svgText = qrSvg(p); } catch (e) { res.append(card(null, h('p', { class: 'err' }, 'Too much text for a QR code.'))); return; }
      const toPng = () => new Promise(resolve => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 1024, 1024); c.toBlob(resolve, 'image/png'); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText); });
      res.append(card(null, h('div', { class: 'qr', html: svgText }), h('div', { class: 'btn-row', style: 'justify-content:center' },
        h('button', { class: 'btn', type: 'button', onclick: async () => { const b = await toPng(); const f = new File([b], 'qr-code.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const u = URL.createObjectURL(b); const a = h('a', { href: u, download: 'qr-code.png' }); document.body.append(a); a.click(); a.remove(); } }, 'Save image'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { try { navigator.clipboard.writeText(svgText); toast('SVG copied'); } catch (e) {} } }, 'Copy SVG')),
        note('Test the code with your camera before printing it.')));
    }
    drawForm(); root.append(card(null, form), res); update();
  }
});

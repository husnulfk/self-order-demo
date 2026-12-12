import{_t as e,ht as t,mt as n,z as r}from"./index-DlSDc5QD.js";import{i,r as a}from"./format-D9P7d3mA.js";function o(e=globalThis){let t=e?.AndroidPrinter;return!t||typeof t.printBase64!=`function`?null:t}function s(e=globalThis){return o(e)!==null}function c(e=globalThis){let t=o(e);if(!t)return{available:!1,connected:null,printerName:null,canSelectPrinter:!1};let n=null;if(typeof t.isConnected==`function`)try{n=!!t.isConnected()}catch{n=null}let r=null;if(typeof t.getPrinterName==`function`)try{r=String(t.getPrinterName()??``).trim()||null}catch{r=null}return{available:!0,connected:n,printerName:r,canSelectPrinter:typeof t.selectPrinter==`function`}}function l(e=globalThis){let t=o(e);return!t||typeof t.selectPrinter!=`function`?!1:(t.selectPrinter(),!0)}async function u(e,t=globalThis){let n=o(t);if(!n)throw Error(`Printer Android tidak terdeteksi. Buka lewat aplikasi kasir Android atau pilih Cetak Browser.`);if(!e.trim())throw Error(`Data struk kosong.`);let r=await n.printBase64(e);if(r===!1)throw Error(`Gagal mencetak struk. Cek daya dan koneksi printer.`);if(typeof r==`string`){let e=r.trim();if(!e)return;try{let t=JSON.parse(e);if(t&&t.ok===!1)throw Error(t.error||t.message||`Printer menolak permintaan cetak.`);return}catch(t){if(t instanceof Error&&!(t instanceof SyntaxError))throw t;if(/^(error|fail)/i.test(e))throw Error(e)}}}var d=27,f=29,p=10;function m(e){return`Rp ${(Number.isFinite(e)?Math.round(e):0).toLocaleString(`id-ID`)}`}function h(e){if(!e)return`-`;let t=new Date(e);return Number.isNaN(t.getTime())?`-`:new Intl.DateTimeFormat(`id-ID`,{timeZone:`Asia/Jakarta`,day:`2-digit`,month:`short`,year:`numeric`,hour:`2-digit`,minute:`2-digit`}).format(t)}function g(e){return e.replaceAll(`×`,`x`).replaceAll(`·`,`-`).replaceAll(`—`,`-`).replaceAll(`–`,`-`).replaceAll(`“`,`"`).replaceAll(`”`,`"`).replaceAll(`‘`,`'`).replaceAll(`’`,`'`).normalize(`NFKD`).replace(/[^\x20-\x7E]/g,``).trim()}function _(e,t){let n=g(e);if(!n)return[];if(n.length<=t)return[n];let r=n.split(/\s+/),i=[],a=``;for(let e of r)if(!a){if(e.length<=t)a=e;else for(let n=0;n<e.length;n+=t){let r=e.slice(n,n+t);r.length===t?i.push(r):a=r}}else if(a.length+1+e.length<=t)a+=` ${e}`;else if(i.push(a),e.length<=t)a=e;else{a=``;for(let n=0;n<e.length;n+=t){let r=e.slice(n,n+t);r.length===t?i.push(r):a=r}}return a&&i.push(a),i}function v(e,t,n){let r=g(e),i=g(t);if(r.length+i.length+1<=n)return r+` `.repeat(n-r.length-i.length)+i;let a=Math.max(4,n-i.length-1),o=r.length>a?r.slice(0,a):r,s=Math.max(1,n-o.length-i.length);return o+` `.repeat(s)+i}var y=class{constructor(){r(this,`bytes`,[])}raw(...e){for(let t of e)this.bytes.push(t&255);return this}init(){return this.raw(d,64)}align(e){let t=e===`center`?1:e===`right`?2:0;return this.raw(d,97,t)}bold(e){return this.raw(d,69,+!!e)}size(e,t){let n=(e?16:0)|!!t;return this.raw(f,33,n)}line(e=``){let t=g(e);for(let e=0;e<t.length;e++)this.bytes.push(t.charCodeAt(e)&127);return this.raw(p)}divider(e,t=`-`){return this.line(t.repeat(e))}feed(e=3){return this.raw(d,100,Math.max(1,Math.min(e,10)))}cut(){return this.raw(f,86,66,0)}build(){return new Uint8Array(this.bytes)}};function b(e){let t=``;for(let n=0;n<e.byteLength;n++)t+=String.fromCharCode(e[n]);return btoa(t)}function x(e,t){let n=t.paperWidth===`80mm`?48:32,r=new y,i=g(t.store?.name||`SELF-ORDER CAFE`).toUpperCase(),a=g(t.store?.tagline||``),o=g(t.store?.instagram||``),s=g(t.store?.whatsapp||``),c=g(e.table_number||String(e.table_id)),l=g(e.code),u=h(e.paid_at??e.created_at),d=g(t.cashierName||``),f=e.items.reduce((e,t)=>e+t.qty,0),p=t.printCount??e.print_count??1;r.init(),r.align(`center`).bold(!0).size(!1,!0);for(let e of _(i,n))r.line(e);if(r.size(!1,!1).bold(!1),a)for(let e of _(a,n))r.line(e);t.isReprint&&(r.bold(!0),r.line(`*** CETAK ULANG${p>1?` (#${p})`:``} ***`),r.bold(!1)),r.align(`left`).divider(n),r.align(`center`).bold(!0).size(!0,!0),r.line(`MEJA ${c}`),r.size(!1,!1).bold(!1).align(`left`),r.line(v(`No. Order`,l,n)),r.line(v(`Waktu`,u,n)),d&&r.line(v(`Kasir`,d,n)),r.divider(n);for(let t of e.items){let e=`${t.qty}x ${t.name}`,i=m(t.price*t.qty);r.bold(!0);let a=n-i.length-1;if(g(e).length<=a)r.line(v(e,i,n));else{for(let t of _(e,n))r.line(t);r.line(v(``,i,n))}if(r.bold(!1),t.qty>1&&r.line(`  ${t.qty} x ${m(t.price)}`),t.variant_name)for(let e of _(`Varian: ${t.variant_name}`,n-2))r.line(`  ${e}`);if(t.addons_summary)for(let e of _(`+ ${t.addons_summary}`,n-2))r.line(`  ${e}`);if(t.note)for(let e of _(`Cat: ${t.note}`,n-2))r.line(`  ${e}`)}r.divider(n),r.line(v(`Total Item`,`${f} pcs`,n)),r.bold(!0).size(!1,!0),r.line(v(`TOTAL`,m(e.total),n)),r.size(!1,!1).bold(!1),r.line(v(`Pembayaran`,`QRIS (LUNAS)`,n)),r.divider(n),r.align(`center`),r.line(`Terima kasih atas pesanan Anda!`);let b=[o?`IG: ${o}`:``,s?`WA: ${s}`:``].filter(Boolean).join(` - `);if(b)for(let e of _(b,n))r.line(e);return r.feed(4).cut(),r.build()}function S(e,t){let n=e===`80mm`?48:32,r=new y,i=g(t?.name||`SELF-ORDER CAFE`).toUpperCase();return r.init().align(`center`).bold(!0).size(!1,!0).line(i).size(!1,!1).line(`TES KONEKSI PRINTER THERMAL`).bold(!1).align(`left`).divider(n).line(v(`Kertas`,`${e} (${n} kol)`,n)).line(v(`Waktu`,h(new Date().toISOString()),n)).line(v(`Status`,`TERHUBUNG`,n)).divider(n).align(`center`).line(`Auto-print siap digunakan!`).feed(4).cut(),r.build()}function C(e){return`Rp ${(Number.isFinite(e)?Math.round(e):0).toLocaleString(`id-ID`)}`}function w(e){if(!e)return`-`;let t=new Date(e);return Number.isNaN(t.getTime())?`-`:new Intl.DateTimeFormat(`id-ID`,{timeZone:`Asia/Jakarta`,day:`2-digit`,month:`short`,year:`numeric`,hour:`2-digit`,minute:`2-digit`}).format(t)}var T=`selforder_printer_prefs:`,E=`selforder_local_printed_orders:`,D=300;function O(e){if(typeof window>`u`)return{};try{let t=window.localStorage.getItem(`${E}${e}`);if(!t)return{};let n=JSON.parse(t),r={};for(let[e,t]of Object.entries(n))t&&typeof t.printed_at==`string`&&t.printed_at&&(r[e]={printed_at:t.printed_at,print_count:typeof t.print_count==`number`&&t.print_count>0?t.print_count:1});return r}catch{return{}}}function k(e,t,n,r){let i=O(e),a=String(t),o=i[a],s={printed_at:n||new Date().toISOString(),print_count:typeof r==`number`&&r>0?Math.max(r,o?.print_count??0):(o?.print_count??0)+1};i[a]=s;let c=Object.keys(i);if(c.length>D&&c.sort((e,t)=>i[e].printed_at.localeCompare(i[t].printed_at)).slice(0,c.length-D).forEach(e=>{delete i[e]}),typeof window<`u`)try{window.localStorage.setItem(`${E}${e}`,JSON.stringify(i))}catch{}return s}function A(e,t){let n=t[String(e.id)];return n?e.printed_at?{...e,print_count:Math.max(e.print_count??1,n.print_count)}:{...e,printed_at:n.printed_at,print_count:Math.max(e.print_count??0,n.print_count)}:e}function j(e){return{autoPrint:e!==`kitchen`,paperWidth:`58mm`,printMode:s()?`android_bridge`:`browser`}}function M(e,t){let n=j(t);if(typeof window>`u`)return n;try{let t=window.localStorage.getItem(`${T}${e}`);if(!t)return n;let r=JSON.parse(t),i=r.printMode===`android_bridge`||r.printMode===`browser`?r.printMode:n.printMode;return{autoPrint:typeof r.autoPrint==`boolean`?r.autoPrint:n.autoPrint,paperWidth:r.paperWidth===`80mm`?`80mm`:`58mm`,printMode:i}}catch{return n}}function N(e,t){if(typeof window<`u`)try{window.localStorage.setItem(`${T}${e}`,JSON.stringify(t))}catch{}}function P(e){return e.replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#39;`)}function F(e,t){return e.filter(e=>e.status===`paid`&&!e.printed_at&&!t.has(e.id)).sort((e,t)=>{let n=new Date(e.paid_at??e.created_at).getTime(),r=new Date(t.paid_at??t.created_at).getTime();return n===r?e.id-t.id:n-r})}function I(e,t){let n=t.paperWidth===`80mm`,r=n?`80mm`:`58mm`,i=n?`72mm`:`48mm`,a=n?`12px`:`10.5px`,o=n?`15px`:`13px`,s=n?`14px`:`12.5px`,c=n?`14px`:`12.5px`,l=P(t.store?.name?.trim()||`Self-Order Cafe`),u=t.store?.tagline?.trim()?P(t.store.tagline.trim()):``,d=t.store?.instagram?.trim()?P(t.store.instagram.trim()):``,f=t.store?.whatsapp?.trim()?P(t.store.whatsapp.trim()):``,p=P(e.table_number||String(e.table_id)),m=P(e.code),h=P(w(e.paid_at??e.created_at)),g=t.cashierName?.trim()?P(t.cashierName.trim()):``,_=e.items.reduce((e,t)=>e+t.qty,0),v=t.printCount??e.print_count??1,y=t.isReprint?`<div class="reprint-badge">*** CETAK ULANG${v>1?` (#${v})`:``} ***</div>`:``,b=e.items.map(e=>{let t=C(e.price*e.qty),n=e.qty>1?`<div class="item-meta">${e.qty} x ${P(C(e.price))}</div>`:``,r=e.variant_name?`<div class="item-meta">Varian: ${P(e.variant_name)}</div>`:``,i=e.addons_summary?`<div class="item-meta">+ ${P(e.addons_summary)}</div>`:``,a=e.note?`<div class="item-note">Cat: ${P(e.note)}</div>`:``;return`
        <div class="item-row">
          <div class="item-main">
            <span class="item-name">${e.qty}x ${P(e.name)}</span>
            <span class="item-price">${P(t)}</span>
          </div>
          ${n}
          ${r}
          ${i}
          ${a}
        </div>
      `}).join(``),x=[d?`IG: ${d}`:``,f?`WA: ${f}`:``].filter(Boolean).join(` · `);return`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk ${m}</title>
  <style>
    @page {
      size: ${r} auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: ${r};
      background: #ffffff;
      color: #000000;
      font-family: "Courier New", Courier, ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: ${a};
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt {
      width: ${i};
      margin: 0 auto;
      padding: 3mm 0 8mm;
    }
    .center {
      text-align: center;
    }
    .store-name {
      font-size: ${o};
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .store-tagline {
      margin-top: 2px;
      font-size: 0.9em;
    }
    .reprint-badge {
      margin-top: 4px;
      padding: 2px 4px;
      border: 1px dashed #000000;
      text-align: center;
      font-weight: 700;
      font-size: 0.92em;
    }
    .divider {
      border: 0;
      border-top: 1px dashed #000000;
      margin: 6px 0;
    }
    .table-box {
      text-align: center;
      font-size: ${s};
      font-weight: 700;
      padding: 3px 0;
      border: 1px solid #000000;
      margin: 4px 0 6px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .meta-label {
      flex-shrink: 0;
    }
    .meta-val {
      text-align: right;
      word-break: break-word;
    }
    .item-row {
      margin-bottom: 5px;
    }
    .item-main {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px;
      font-weight: 700;
    }
    .item-name {
      flex: 1;
      word-break: break-word;
    }
    .item-price {
      flex-shrink: 0;
      white-space: nowrap;
    }
    .item-meta, .item-note {
      padding-left: 8px;
      font-size: 0.9em;
      word-break: break-word;
    }
    .item-note {
      font-style: italic;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: ${c};
      font-weight: 700;
      margin: 4px 0;
    }
    .footer {
      margin-top: 6px;
      text-align: center;
      font-size: 0.9em;
    }
    .footer-contact {
      margin-top: 3px;
      font-size: 0.85em;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="store-name">${l}</div>
      ${u?`<div class="store-tagline">${u}</div>`:``}
    </div>
    ${y}
    <hr class="divider" />
    <div class="table-box">MEJA ${p}</div>
    <div class="meta-row">
      <span class="meta-label">No. Order</span>
      <span class="meta-val">${m}</span>
    </div>
    <div class="meta-row">
      <span class="meta-label">Waktu</span>
      <span class="meta-val">${h}</span>
    </div>
    ${g?`<div class="meta-row"><span class="meta-label">Kasir</span><span class="meta-val">${g}</span></div>`:``}
    <hr class="divider" />
    ${b}
    <hr class="divider" />
    <div class="meta-row">
      <span class="meta-label">Total Item</span>
      <span class="meta-val">${_} pcs</span>
    </div>
    <div class="total-row">
      <span>TOTAL</span>
      <span>${P(C(e.total))}</span>
    </div>
    <div class="meta-row">
      <span class="meta-label">Pembayaran</span>
      <span class="meta-val">QRIS (LUNAS)</span>
    </div>
    <hr class="divider" />
    <div class="footer">
      <div>Terima kasih atas pesanan Anda!</div>
      ${x?`<div class="footer-contact">${x}</div>`:``}
    </div>
  </div>
</body>
</html>`}function L(e,t){return typeof window>`u`||typeof document>`u`?Promise.resolve():new Promise(n=>{let r=I(e,t),i=document.createElement(`iframe`);i.setAttribute(`aria-hidden`,`true`),i.style.position=`fixed`,i.style.right=`0`,i.style.bottom=`0`,i.style.width=`0`,i.style.height=`0`,i.style.border=`0`,i.style.visibility=`hidden`;let a=!1,o=!1,s=()=>{a||(a=!0,n())},c=()=>{o||(o=!0,i.remove())},l=()=>{s(),setTimeout(c,250)};document.body.appendChild(i);let u=i.contentDocument??i.contentWindow?.document,d=i.contentWindow;!u||!d?(s(),c()):(u.open(),u.write(r),u.close(),setTimeout(()=>{try{d.addEventListener(`afterprint`,l,{once:!0}),d.focus(),d.print()}catch{l();return}setTimeout(s,300),setTimeout(c,6e4)},80))})}function R(e){switch(e){case`android_bridge`:return`Printer Android`;case`browser`:return`Browser`}}async function z(e,t,n){n.printMode===`browser`?await L(e,{...t,paperWidth:n.paperWidth}):await u(b(x(e,{...t,paperWidth:n.paperWidth})))}async function B(e,t){e.printMode===`browser`?await L({id:0,code:`TEST-PRINT`,table_id:1,table_number:`01`,status:`paid`,total:0,created_at:new Date().toISOString(),paid_at:new Date().toISOString(),items:[{id:1,menu_item_id:0,name:`Tes Koneksi Printer`,price:0,qty:1,note:`Ukuran kertas ${e.paperWidth}`}]},{paperWidth:e.paperWidth,store:t,isReprint:!1}):await u(b(S(e.paperWidth,t)))}var V=e(t(),1),H=n();function U({order:e,store:t,cashierName:n,paperWidth:r,onPaperWidthChange:o,isPrinting:s,onPrint:c,onClose:l}){if((0,V.useEffect)(()=>{if(!e)return;let t=e=>{e.key===`Escape`&&l()};return window.addEventListener(`keydown`,t),()=>window.removeEventListener(`keydown`,t)},[e,l]),!e)return null;let u=e.items.reduce((e,t)=>e+t.qty,0),d=!!e.printed_at,f=r===`80mm`;return(0,H.jsx)(`div`,{role:`dialog`,"aria-modal":`true`,"aria-labelledby":`receipt-preview-title`,className:`fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs`,onClick:l,children:(0,H.jsxs)(`div`,{className:`flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-black/10`,onClick:e=>e.stopPropagation(),children:[(0,H.jsxs)(`div`,{className:`flex items-center justify-between border-b border-black/[0.06] px-5 py-4`,children:[(0,H.jsxs)(`div`,{children:[(0,H.jsx)(`h2`,{id:`receipt-preview-title`,className:`text-base font-semibold tracking-[-0.015em] text-[#1D1D1F]`,children:`Pratinjau Struk Thermal`}),(0,H.jsxs)(`p`,{className:`text-xs text-[#6E6E73]`,children:[e.code,` · Meja `,e.table_number||e.table_id]})]}),(0,H.jsx)(`button`,{type:`button`,onClick:l,"aria-label":`Tutup pratinjau struk`,className:`inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-black/[0.08]`,children:`✕`})]}),(0,H.jsxs)(`div`,{className:`flex items-center justify-between border-b border-black/[0.06] bg-[#FAFAFC] px-5 py-2.5`,children:[(0,H.jsx)(`span`,{className:`text-xs font-medium text-[#6E6E73]`,children:`Ukuran kertas thermal`}),(0,H.jsx)(`div`,{className:`inline-flex rounded-full bg-black/[0.06] p-0.5 text-xs font-semibold`,children:[`58mm`,`80mm`].map(e=>(0,H.jsx)(`button`,{type:`button`,onClick:()=>o(e),className:`rounded-full px-3 py-1 transition-colors ${r===e?`bg-white text-[#1D1D1F] shadow-xs`:`text-[#6E6E73] hover:text-[#1D1D1F]`}`,children:e},e))})]}),(0,H.jsx)(`div`,{className:`overflow-y-auto bg-[#ECECEF] p-5`,children:(0,H.jsxs)(`div`,{className:`mx-auto rounded-sm bg-white px-4 py-5 font-mono text-black shadow-md ring-1 ring-black/10 ${f?`w-[302px] text-[12px]`:`w-[224px] text-[10.5px]`} leading-[1.35]`,children:[(0,H.jsxs)(`div`,{className:`text-center`,children:[(0,H.jsx)(`p`,{className:`font-bold uppercase tracking-wide ${f?`text-[15px]`:`text-[13px]`}`,children:t?.name||`Self-Order Cafe`}),t?.tagline&&(0,H.jsx)(`p`,{className:`mt-0.5 text-[0.9em]`,children:t.tagline})]}),d&&(0,H.jsxs)(`div`,{className:`mt-2 border border-dashed border-black px-1.5 py-0.5 text-center text-[0.9em] font-bold`,children:[`*** CETAK ULANG (#`,(e.print_count??1)+1,`) ***`]}),(0,H.jsx)(`hr`,{className:`my-2 border-0 border-t border-dashed border-black`}),(0,H.jsxs)(`div`,{className:`my-1.5 border border-black py-1 text-center font-bold ${f?`text-[14px]`:`text-[12.5px]`}`,children:[`MEJA `,e.table_number||e.table_id]}),(0,H.jsxs)(`div`,{className:`space-y-0.5`,children:[(0,H.jsxs)(`div`,{className:`flex justify-between gap-2`,children:[(0,H.jsx)(`span`,{children:`No. Order`}),(0,H.jsx)(`span`,{className:`text-right font-semibold`,children:e.code})]}),(0,H.jsxs)(`div`,{className:`flex justify-between gap-2`,children:[(0,H.jsx)(`span`,{children:`Waktu`}),(0,H.jsx)(`span`,{className:`text-right`,children:a(e.paid_at??e.created_at)})]}),n&&(0,H.jsxs)(`div`,{className:`flex justify-between gap-2`,children:[(0,H.jsx)(`span`,{children:`Kasir`}),(0,H.jsx)(`span`,{className:`text-right`,children:n})]})]}),(0,H.jsx)(`hr`,{className:`my-2 border-0 border-t border-dashed border-black`}),(0,H.jsx)(`div`,{className:`space-y-1.5`,children:e.items.map(e=>(0,H.jsxs)(`div`,{children:[(0,H.jsxs)(`div`,{className:`flex justify-between gap-2 font-bold`,children:[(0,H.jsxs)(`span`,{className:`break-words`,children:[e.qty,`x `,e.name]}),(0,H.jsx)(`span`,{className:`shrink-0 whitespace-nowrap`,children:i(e.price*e.qty)})]}),e.qty>1&&(0,H.jsxs)(`div`,{className:`pl-2 text-[0.9em]`,children:[e.qty,` x `,i(e.price)]}),e.variant_name&&(0,H.jsxs)(`div`,{className:`pl-2 text-[0.9em]`,children:[`Varian: `,e.variant_name]}),e.addons_summary&&(0,H.jsxs)(`div`,{className:`pl-2 text-[0.9em]`,children:[`+ `,e.addons_summary]}),e.note&&(0,H.jsxs)(`div`,{className:`pl-2 text-[0.9em] italic`,children:[`Cat: `,e.note]})]},e.id))}),(0,H.jsx)(`hr`,{className:`my-2 border-0 border-t border-dashed border-black`}),(0,H.jsxs)(`div`,{className:`flex justify-between gap-2`,children:[(0,H.jsx)(`span`,{children:`Total Item`}),(0,H.jsxs)(`span`,{children:[u,` pcs`]})]}),(0,H.jsxs)(`div`,{className:`my-1 flex justify-between gap-2 font-bold ${f?`text-[14px]`:`text-[12.5px]`}`,children:[(0,H.jsx)(`span`,{children:`TOTAL`}),(0,H.jsx)(`span`,{children:i(e.total)})]}),(0,H.jsxs)(`div`,{className:`flex justify-between gap-2`,children:[(0,H.jsx)(`span`,{children:`Pembayaran`}),(0,H.jsx)(`span`,{children:`QRIS (LUNAS)`})]}),(0,H.jsx)(`hr`,{className:`my-2 border-0 border-t border-dashed border-black`}),(0,H.jsxs)(`div`,{className:`text-center text-[0.9em]`,children:[(0,H.jsx)(`p`,{children:`Terima kasih atas pesanan Anda!`}),(t?.instagram||t?.whatsapp)&&(0,H.jsx)(`p`,{className:`mt-0.5 text-[0.85em]`,children:[t.instagram?`IG: ${t.instagram}`:``,t.whatsapp?`WA: ${t.whatsapp}`:``].filter(Boolean).join(` · `)})]})]})}),(0,H.jsxs)(`div`,{className:`flex items-center justify-between gap-3 border-t border-black/[0.06] px-5 py-3.5`,children:[(0,H.jsx)(`div`,{className:`text-xs text-[#6E6E73]`,children:e.printed_at?(0,H.jsxs)(`span`,{children:[`Tercetak `,e.print_count??1,`× · `,a(e.printed_at)]}):(0,H.jsx)(`span`,{children:`Belum pernah dicetak`})}),(0,H.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,H.jsx)(`button`,{type:`button`,onClick:l,className:`inline-flex min-h-[40px] items-center rounded-full bg-[#F5F5F7] px-4 text-xs font-medium text-[#1D1D1F] hover:bg-black/[0.06]`,children:`Tutup`}),(0,H.jsx)(`button`,{type:`button`,disabled:s,onClick:()=>c(e),className:`inline-flex min-h-[40px] items-center rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-black/85 disabled:opacity-50`,children:s?`Mencetak...`:d?`Cetak Ulang`:`Cetak Struk`})]})]})]})})}export{M as a,k as c,c as d,l as f,O as i,N as l,z as n,A as o,R as r,B as s,U as t,F as u};
/* tax.js — รายงานรายรับ-รายจ่ายสำหรับยื่นภาษี: พิมพ์ A4 / บันทึก PDF และส่งออก Excel */
const TH_M=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
let taxD=null;
function taxRange(){
 const y=Number($('#tx_y').value),m=Number($('#tx_m').value);
 if(!m)return{from:`${y}-01-01`,to:`${y}-12-31`,label:`ทั้งปี พ.ศ. ${y+543}`};
 const mm=String(m).padStart(2,'0'),last=new Date(Date.UTC(y,m,0)).getUTCDate();
 return{from:`${y}-${mm}-01`,to:`${y}-${mm}-${last}`,label:`${TH_M[m-1]} พ.ศ. ${y+543}`};
}
function taxDlg(){
 const y=bkkNow().getUTCFullYear(),ys=[y,y-1,y-2].map(v=>`<option value="${v}">พ.ศ. ${v+543}</option>`).join('');
 dlg(`<h3>รายงานภาษี (รายรับ-รายจ่าย)</h3><p class="sub">สรุปยอดขาย ค่าใช้จ่าย และรายการซื้อสินค้า ไว้ให้ผู้ทำบัญชีหรือสรรพากรตรวจ — พิมพ์ได้ทั้งแบบกระดาษและ PDF</p>
 <div class="row2"><label class="fld"><span class="lbl">ปี</span><select id="tx_y" class="inp">${ys}</select></label><label class="fld"><span class="lbl">เดือน</span><select id="tx_m" class="inp"><option value="0">ทั้งปี</option>${TH_M.map((n,i)=>`<option value="${i+1}">${n}</option>`).join('')}</select></label></div>
 <div id="tx_out" class="sub" style="margin-top:8px"></div><div class="err" id="perr" role="alert"></div>
 <div class="acts2"><button class="btn pri lg" onclick="taxGo('print')">พิมพ์ / บันทึก PDF</button><button class="btn lg" onclick="taxGo('xlsx')">ดาวน์โหลด Excel</button><button class="btn" id="donebtn" onclick="closeDlg()">ปิด</button></div>`,'donebtn');
}
async function taxGo(mode){
 const rg=taxRange(),o=$('#tx_out');if(o)o.textContent='กำลังรวบรวมข้อมูล…';
 try{taxD=await api({action:'posTax',from:rg.from,to:rg.to},30000);taxD.label=rg.label}catch(e){if(o)o.textContent='';$('#perr').textContent=e.message;return}
 if(o)o.innerHTML=`${esc(rg.label)}: ${taxD.bills} บิล · รายรับ ${fm(taxD.total)} บาท · ค่าใช้จ่าย ${fm(taxD.expTotal)} บาท`;
 if(mode==='print')taxPrint();else try{await taxXlsx()}catch(e){$('#perr').textContent=e.message}
}
function taxMonths(d){
 const m={};const g=k=>m[k]||(m[k]={k,inc:0,cost:0,exp:0,buy:0});
 d.days.forEach(x=>{const o=g(x.day.slice(0,7));o.inc=r2(o.inc+x.total);o.cost=r2(o.cost+x.cost)});
 d.exp.forEach(x=>{const o=g(x.day.slice(0,7));o.exp=r2(o.exp+x.amount)});
 d.buys.forEach(x=>{const o=g(x.day.slice(0,7));o.buy=r2(o.buy+x.total)});
 return Object.values(m).sort((a,b)=>a.k<b.k?-1:1);
}
const taxMon=k=>TH_M[+k.slice(5,7)-1]+' '+(+k.slice(0,4)+543);
function taxHtml(d){
 const net=r2(d.total-d.cost-d.expTotal),R=(a,b,c)=>`<tr${c?` class="${c}"`:''}><td>${a}</td><td class="r">${b}</td></tr>`;
 const mon=taxMonths(d);
 return `<div class="txh"><h1>รายงานรายรับ-รายจ่าย</h1><div>${esc(cfg.shop||'ร้านค้า')}${cfg.addr?' · '+esc(cfg.addr):''}${cfg.tel?' · โทร '+esc(cfg.tel):''}</div><div>ช่วงเวลา: <b>${esc(d.label)}</b> (${esc(dthai(d.from))} – ${esc(dthai(d.to))})</div><div class="sm">ผู้ประกอบการ ...................................... เลขประจำตัวผู้เสียภาษี ..............................</div></div>
 <h2>1. สรุป</h2><table class="tx">
 ${R('ยอดขายเงินสด',fm(d.cash))}${R('ยอดขายโอนเงิน',fm(d.transfer))}${R('ยอดขายเชื่อ (ติดไว้)',fm(d.credit))}
 ${R('<b>รวมรายรับตามบิลขาย</b> (หักคืนสินค้า/ส่วนลดแล้ว)',`<b>${fm(d.total)}</b>`,'sum')}
 ${R('ต้นทุนสินค้าที่ขายไป',fm(d.cost))}
 ${d.expTotal?Object.keys(d.expBy).map(k=>R('ค่าใช้จ่าย: '+esc(k),fm(d.expBy[k]))).join(''):R('ค่าใช้จ่ายอื่น','0.00')}
 ${R('<b>รวมค่าใช้จ่ายอื่น</b>',`<b>${fm(d.expTotal)}</b>`,'sum')}
 ${R('<b>กำไร (ขาดทุน) เบื้องต้น</b> = รายรับ − ต้นทุนสินค้า − ค่าใช้จ่ายอื่น',`<b>${fm(net)}</b>`,'sum')}
 </table>
 <p class="sm">จำนวนบิลขาย ${fm(d.bills)} บิล · คืนสินค้า ${fm(d.returns)} บาท · ส่วนลดรวม ${fm(d.disc)} บาท · บิลที่ยกเลิก ${fm(d.voided)} บิล (ไม่นับรวม)<br>ซื้อสินค้าเข้าร้านตามบิลรับของ ${fm(d.buysTotal)} บาท · รับชำระหนี้ลูกค้าในช่วงนี้ ${fm(d.debtIn)} บาท<br>หมายเหตุ: ถ้ายื่นตามเกณฑ์เงินสด รายได้ขายเชื่อให้นับเมื่อได้รับชำระเงินจริง</p>
 ${mon.length>1?`<h2>2. สรุปรายเดือน</h2><table class="tx"><tr><th>เดือน</th><th class="r">รายรับ</th><th class="r">ต้นทุนสินค้าที่ขาย</th><th class="r">ค่าใช้จ่ายอื่น</th><th class="r">ซื้อสินค้าเข้าร้าน</th></tr>${mon.map(x=>`<tr><td>${taxMon(x.k)}</td><td class="r">${fm(x.inc)}</td><td class="r">${fm(x.cost)}</td><td class="r">${fm(x.exp)}</td><td class="r">${fm(x.buy)}</td></tr>`).join('')}<tr class="sum"><td>รวม</td><td class="r">${fm(d.total)}</td><td class="r">${fm(d.cost)}</td><td class="r">${fm(d.expTotal)}</td><td class="r">${fm(d.buysTotal)}</td></tr></table>`:''}
 <h2 class="pb">${mon.length>1?'3':'2'}. รายรับรายวัน</h2>${d.days.length?`<table class="tx"><tr><th>วันที่</th><th class="r">บิล</th><th>เลขที่บิล (แรก – สุดท้าย)</th><th class="r">เงินสด</th><th class="r">โอน</th><th class="r">ขายเชื่อ</th><th class="r">รวม</th></tr>${d.days.map(x=>`<tr><td>${esc(dthai(x.day))}</td><td class="r">${x.bills}</td><td>${esc(x.first)} – ${esc(x.last)}</td><td class="r">${fm(x.cash)}</td><td class="r">${fm(x.transfer)}</td><td class="r">${fm(x.credit)}</td><td class="r">${fm(x.total)}</td></tr>`).join('')}<tr class="sum"><td>รวม</td><td class="r">${fm(d.bills)}</td><td></td><td class="r">${fm(d.cash)}</td><td class="r">${fm(d.transfer)}</td><td class="r">${fm(d.credit)}</td><td class="r">${fm(d.total)}</td></tr></table>`:'<p class="sm">ไม่มีรายการขายในช่วงนี้</p>'}
 <h2 class="pb">${mon.length>1?'4':'3'}. รายการค่าใช้จ่าย</h2>${d.exp.length?`<table class="tx"><tr><th>วันที่</th><th>หมวด</th><th>รายละเอียด</th><th>จ่ายโดย</th><th class="r">บาท</th></tr>${d.exp.map(x=>`<tr><td>${esc(dthai(x.day))}</td><td>${esc(x.cat)}</td><td>${esc(x.note||'')}</td><td>${x.method==='transfer'?'โอน':'เงินสด'}</td><td class="r">${fm(x.amount)}</td></tr>`).join('')}<tr class="sum"><td colspan="4">รวม</td><td class="r">${fm(d.expTotal)}</td></tr></table>`:'<p class="sm">ไม่มีรายการค่าใช้จ่ายที่บันทึกไว้</p>'}
 <h2>${mon.length>1?'5':'4'}. รายการซื้อสินค้าเข้าร้าน (อ้างอิงบิลของผู้ขาย)</h2>${d.buys.length?`<table class="tx"><tr><th>วันที่</th><th>ผู้ขาย</th><th>เลขที่บิล</th><th class="r">บาท</th></tr>${d.buys.map(x=>`<tr><td>${esc(dthai(x.day))}</td><td>${esc(x.sup||'')}</td><td>${esc(x.invoice||'')}</td><td class="r">${fm(x.total)}</td></tr>`).join('')}<tr class="sum"><td colspan="3">รวม</td><td class="r">${fm(d.buysTotal)}</td></tr></table>`:'<p class="sm">ไม่มีรายการรับของที่บันทึกไว้</p>'}
 <p class="sm" style="margin-top:14px">จัดทำโดยระบบขายหน้าร้าน เมื่อ ${esc(tthai(bkkNow().toISOString().slice(0,19).replace('T',' ')))} — ตัวเลขเป็นข้อมูลเบื้องต้นจากที่บันทึกในระบบ ควรตรวจกับเอกสารจริงก่อนยื่น</p>`;
}
function taxPrint(){
 let e=document.getElementById('taxdoc');if(!e){e=document.createElement('div');e.id='taxdoc';document.body.appendChild(e)}
 e.innerHTML=taxHtml(taxD);
 let st=document.getElementById('pstyle');if(!st){st=document.createElement('style');st.id='pstyle';document.head.appendChild(st)}
 st.textContent='@page{size:A4;margin:12mm}';
 document.body.classList.add('ptax');
 setTimeout(()=>{window.print();setTimeout(()=>document.body.classList.remove('ptax'),600)},60);
}
async function taxXlsx(){
 const d=taxD;toast('กำลังสร้างไฟล์ Excel…');
 const E=await xlLoad(),wb=new E.Workbook(),F={name:'Tahoma',size:11},mon=taxMonths(d);
 const sheet=(name,cols,title)=>{
  const ws=wb.addWorksheet(name,{pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:.4,right:.4,top:.5,bottom:.5,header:.3,footer:.3}}});
  ws.columns=cols.map(c=>({width:c[1]}));
  ws.mergeCells(1,1,1,cols.length);ws.getCell('A1').value=`${title} — ${cfg.shop||'ร้านค้า'}`;ws.getCell('A1').font={bold:true,size:15,name:'Tahoma'};
  ws.mergeCells(2,1,2,cols.length);ws.getCell('A2').value=`ช่วงเวลา ${d.label} (${dthai(d.from)} – ${dthai(d.to)})`;ws.getCell('A2').font=F;
  const h=ws.getRow(4);cols.forEach((c,i)=>{const x=h.getCell(i+1);x.value=c[0];Object.assign(x,{style:{...XL_HEAD,border:XL_BD}})});h.height=28;
  ws.views=[{state:'frozen',ySplit:4}];
  return ws;
 };
 const put=(ws,row,vals,fmts,bold)=>{const r=ws.getRow(row);vals.forEach((v,i)=>{const c=r.getCell(i+1);c.value=v;c.border=XL_BD;c.font={...F,bold:!!bold};if(fmts[i])c.numFmt=fmts[i]});return r};
 // 1) สรุป
 {const ws=sheet('สรุป',[['รายการ',52],['บาท',18]],'สรุปรายรับ-รายจ่าย');
  const net=r2(d.total-d.cost-d.expTotal);
  const rows=[['ยอดขายเงินสด',d.cash],['ยอดขายโอนเงิน',d.transfer],['ยอดขายเชื่อ (ติดไว้)',d.credit]];
  let n=5;rows.forEach(r=>{put(ws,n++,r,['','#,##0.00']);});
  put(ws,n++,['รวมรายรับตามบิลขาย (หักคืนสินค้า/ส่วนลดแล้ว)',{formula:'SUM(B5:B7)',result:d.total}],['','#,##0.00'],true);
  const c0=n;put(ws,n++,['ต้นทุนสินค้าที่ขายไป',d.cost],['','#,##0.00']);
  const e0=n;Object.keys(d.expBy).forEach(k=>put(ws,n++,['ค่าใช้จ่าย: '+k,d.expBy[k]],['','#,##0.00']));
  const e1=n-1;const et=n;put(ws,n++,['รวมค่าใช้จ่ายอื่น',e1>=e0?{formula:`SUM(B${e0}:B${e1})`,result:d.expTotal}:0],['','#,##0.00'],true);
  put(ws,n++,['กำไร (ขาดทุน) เบื้องต้น = รายรับ − ต้นทุนสินค้า − ค่าใช้จ่ายอื่น',{formula:`B8-B${c0}-B${et}`,result:net}],['','#,##0.00'],true);
  n++;[['จำนวนบิลขาย',d.bills],['คืนสินค้า',d.returns],['ส่วนลดรวม',d.disc],['บิลที่ยกเลิก (ไม่นับรวม)',d.voided],['ซื้อสินค้าเข้าร้านตามบิลรับของ',d.buysTotal],['รับชำระหนี้ลูกค้าในช่วงนี้',d.debtIn]].forEach(r=>put(ws,n++,r,['','#,##0.00']));
  n++;ws.mergeCells(n,1,n,2);ws.getCell(n,1).value='หมายเหตุ: ถ้ายื่นตามเกณฑ์เงินสด รายได้ขายเชื่อให้นับเมื่อได้รับชำระเงินจริง · ตัวเลขเป็นข้อมูลเบื้องต้นจากระบบ ควรตรวจกับเอกสารจริงก่อนยื่น';ws.getCell(n,1).font={...F,size:10,color:{argb:'FF5C6B8A'}};ws.getCell(n,1).alignment={wrapText:true,vertical:'top'};ws.getRow(n).height=32;
 }
 // 2) รายเดือน
 {const ws=sheet('รายเดือน',[['เดือน',20],['รายรับ',16],['ต้นทุนสินค้าที่ขาย',20],['ค่าใช้จ่ายอื่น',16],['ซื้อสินค้าเข้าร้าน',18]],'สรุปรายเดือน');
  mon.forEach((x,i)=>put(ws,5+i,[taxMon(x.k),x.inc,x.cost,x.exp,x.buy],['','#,##0.00','#,##0.00','#,##0.00','#,##0.00']));
  const a=5,b=4+mon.length,t=5+mon.length;put(ws,t,['รวม',...'BCDE'.split('').map((c,i)=>mon.length?{formula:`SUM(${c}${a}:${c}${b})`,result:[d.total,d.cost,d.expTotal,d.buysTotal][i]}:0)],['','#,##0.00','#,##0.00','#,##0.00','#,##0.00'],true);}
 // 3) รายรับรายวัน
 {const ws=sheet('รายรับรายวัน',[['วันที่',14],['จำนวนบิล',10],['เลขที่บิลแรก',18],['เลขที่บิลสุดท้าย',18],['เงินสด',14],['โอน',14],['ขายเชื่อ',14],['รวม',14]],'รายรับรายวัน');
  const f=['','0','','','#,##0.00','#,##0.00','#,##0.00','#,##0.00'];
  d.days.forEach((x,i)=>put(ws,5+i,[dthai(x.day),x.bills,x.first,x.last,x.cash,x.transfer,x.credit,x.total],f));
  const a=5,b=4+d.days.length,t=b+1;put(ws,t,['รวม',...'BEFGH'.split('').map((c,i)=>d.days.length?{formula:`SUM(${c}${a}:${c}${b})`,result:[d.bills,d.cash,d.transfer,d.credit,d.total][i]}:0).slice(0,1),'','',...'EFGH'.split('').map((c,i)=>d.days.length?{formula:`SUM(${c}${a}:${c}${b})`,result:[d.cash,d.transfer,d.credit,d.total][i]}:0)],f,true);}
 // 4) ค่าใช้จ่าย
 {const ws=sheet('ค่าใช้จ่าย',[['วันที่',14],['หมวด',18],['รายละเอียด',36],['จ่ายโดย',12],['บาท',14]],'รายการค่าใช้จ่าย');
  d.exp.forEach((x,i)=>put(ws,5+i,[dthai(x.day),x.cat,x.note||'',x.method==='transfer'?'โอน':'เงินสด',x.amount],['','','','','#,##0.00']));
  const b=4+d.exp.length;put(ws,b+1,['รวม','','','',d.exp.length?{formula:`SUM(E5:E${b})`,result:d.expTotal}:0],['','','','','#,##0.00'],true);}
 // 5) ซื้อสินค้า
 {const ws=sheet('ซื้อสินค้าเข้าร้าน',[['วันที่',14],['ผู้ขาย',28],['เลขที่บิลผู้ขาย',20],['บาท',14]],'รายการซื้อสินค้าเข้าร้าน');
  d.buys.forEach((x,i)=>put(ws,5+i,[dthai(x.day),x.sup||'',x.invoice||'',x.total],['','','','#,##0.00']));
  const b=4+d.buys.length;put(ws,b+1,['รวม','','',d.buys.length?{formula:`SUM(D5:D${b})`,result:d.buysTotal}:0],['','','','#,##0.00'],true);}
 await xlSave(wb,`รายงานภาษี-${d.from}-${d.to}.xlsx`);toast('ดาวน์โหลดไฟล์ Excel แล้ว');
}

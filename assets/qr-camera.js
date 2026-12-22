/* [codex] 01a20fd9-f999-7b90-8b1b-b8cd977d4517 · R13 rear camera QR reader, entirely on device. */
(function(global){
  'use strict';
  const token=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)?value:null;
  function decodeFrame(video,canvas,decoder=global.jsQR){
    if(!video.videoWidth||!video.videoHeight||typeof decoder!=='function')return null;
    const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return null;
    context.drawImage(video,0,0,canvas.width,canvas.height);
    const image=context.getImageData(0,0,canvas.width,canvas.height),result=decoder(image.data,image.width,image.height,{inversionAttempts:'attemptBoth'});
    return result?{token:token(result.data),found:true}:null;
  }
  function create({video,area,onCode,onStatus,media=global.navigator?.mediaDevices,clock=()=>Date.now()}){
    const canvas=global.document.createElement('canvas');let stream=null,active=false,timer=null,generation=0;
    const stop=()=>{generation++;active=false;if(timer!==null){global.clearTimeout(timer);timer=null}stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;area.hidden=true;canvas.width=canvas.height=1;};
    async function start(){
      stop();const attempt=++generation;
      if(!global.isSecureContext||!media?.getUserMedia){onStatus('Kamera için HTTPS ve kamera desteği gerekiyor. Bilet kodunu elle girebilirsin.');return;}
      if(typeof global.jsQR!=='function'){onStatus('Yerel QR okuyucu yüklenemedi. Sayfayı yenile veya bilet kodunu gir.');return;}
      onStatus('Kamera izni bekleniyor…');area.hidden=false;
      try{
        const acquired=await media.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
        if(generation!==attempt){acquired.getTracks().forEach(t=>t.stop());return;}
        stream=acquired;video.srcObject=stream;await video.play();if(generation!==attempt)return;active=true;
        let deadline=clock()+120000;onStatus('QR kodunu çerçevenin içine getir.');
        async function tick(){
          if(!active||attempt!==generation)return;
          if(clock()>deadline){stop();onStatus('Kamera zaman aşımına uğradı. Bilet kodunu elle gir veya kamerayı yeniden aç.');return;}
          let found;
          try{found=decodeFrame(video,canvas);}
          catch{stop();onStatus('QR okunamadı. Kamerayı yeniden aç veya bilet kodunu gir.');return;}
          if(found?.token){
            stop();const submission=generation;onStatus('Bilet doğrulanıyor…');
            try{await onCode(found.token);}
            catch{if(generation===submission)onStatus('Kod okundu. Giriş sonucu alınamadı. Tekrar okutmadan önce son giriş kaydını kontrol et.');}
            return;
          }
          if(found?.found)onStatus('Bu bir Archify bilet kodu değil. Başka bir QR okut.');
          if(active)timer=global.setTimeout(tick,170);
        }
        void tick();
      }catch(error){if(generation!==attempt)return;stop();onStatus(error?.name==='NotAllowedError'?'Kamera izni verilmedi. Bilet kodunu elle gir veya tarayıcıdan kamera izni ver.':'Kamera açılamadı. Başka bir kamera veya bilet kodu kullan.');}
    }
    return {start,stop};
  }
  global.ArchifyQR=Object.freeze({create,decodeFrame,token});
})(window);

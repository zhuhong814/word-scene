// Prefer formats supported by both the recorder and the local audio player.
export function recordingTypes(Recorder,canPlay){
  return ['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus']
    .filter(type=>Recorder.isTypeSupported?.(type)&&canPlay(type));
}
export function recordingBlob(chunks,mime=''){
  const data=chunks.filter(chunk=>chunk.size>0);
  if(!data.length)throw Error('没有收到音频，请录制几秒后再试。');
  // Some browsers only expose the actual container type in the final chunk.
  const type=data.find(chunk=>chunk.type)?.type||mime;
  if(!type)throw Error('浏览器未提供音频格式，请换用 Safari 或 Chrome 重录。');
  return new Blob(data,{type});
}
export class VoiceRecording{
  constructor({getStream,Recorder,canPlay,onState,onReady,onError,maxMs=120000}){
    Object.assign(this,{getStream,Recorder,canPlay,onState,onReady,onError,maxMs});
    this.generation=0;this.phase='idle';this.stream=null;this.recorder=null;this.timer=null;
  }
  async start(){
    if(this.phase!=='idle')return;
    const generation=++this.generation;this.phase='requesting';this.onState(this.phase);
    try{
      const stream=await this.getStream();
      if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
      this.stream=stream;
      let recorder;
      const types=recordingTypes(this.Recorder,this.canPlay);
      for(const type of types){try{recorder=new this.Recorder(stream,{mimeType:type});break;}catch{/* Try the next supported container. */}}
      recorder??=new this.Recorder(stream);
      this.recorder=recorder;const chunks=[];
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      recorder.onerror=()=>this.fail(generation,'录音被中断，请重新录制；未覆盖学习记录。');
      recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        if(generation!==this.generation)return;
        clearTimeout(this.timer);this.stream=null;this.recorder=null;this.phase='idle';this.onState(this.phase);
        try{const blob=recordingBlob(chunks,recorder.mimeType);this.onReady(blob);}catch(error){this.onError(error.message);}
      };
      // A single final chunk avoids fragmented MP4 compatibility issues on Safari.
      recorder.start();this.phase='recording';this.onState(this.phase);
      this.timer=setTimeout(()=>this.stop(),this.maxMs);
    }catch(error){this.fail(generation,error?.name==='NotAllowedError'?'麦克风未获允许，请在浏览器设置中允许录音。':'未能开始录音，请检查麦克风是否被占用，然后重试。');}
  }
  stop(){
    if(this.phase!=='recording')return;
    clearTimeout(this.timer);this.phase='stopping';this.onState(this.phase);
    try{this.recorder.stop();}catch{this.fail(this.generation,'未能结束录音，请重新录制。');}
  }
  fail(generation,message){if(generation!==this.generation)return;this.dispose();this.onState('idle');this.onError(message);}
  dispose(){
    this.generation++;clearTimeout(this.timer);
    if(this.recorder&&this.recorder.state!=='inactive'){try{this.recorder.stop();}catch{}}
    this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.recorder=null;this.phase='idle';
  }
}

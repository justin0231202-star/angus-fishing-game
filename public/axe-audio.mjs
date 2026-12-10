// A short low plop, followed by a soft splash and two water bubbles.
export function playWaterPlop(context){
 const at=context.currentTime;
 function bubble(start,frequency,volume,duration){
  const oscillator=context.createOscillator(),gain=context.createGain();oscillator.type='sine';
  oscillator.frequency.setValueAtTime(frequency,start);oscillator.frequency.exponentialRampToValueAtTime(frequency*.29,start+duration);
  gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.012);gain.gain.exponentialRampToValueAtTime(.001,start+duration);
  oscillator.connect(gain);gain.connect(context.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(start);oscillator.stop(start+duration+.03);
 }
 bubble(at,230,.24,.24);bubble(at+.19,470,.065,.12);bubble(at+.31,340,.045,.15);
 const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.52),context.sampleRate),samples=buffer.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2);
 const noise=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();noise.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(1500,at);filter.frequency.exponentialRampToValueAtTime(450,at+.5);filter.Q.value=.7;
 gain.gain.setValueAtTime(.001,at);gain.gain.linearRampToValueAtTime(.20,at+.025);gain.gain.exponentialRampToValueAtTime(.001,at+.5);
 noise.connect(filter);filter.connect(gain);gain.connect(context.destination);noise.onended=()=>{noise.disconnect();filter.disconnect();gain.disconnect();};noise.start(at);noise.stop(at+.55);
}

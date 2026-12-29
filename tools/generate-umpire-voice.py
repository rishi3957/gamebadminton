#!/usr/bin/env python3
"""Regenerate original score speech locally with optional FFmpeg/libflite (RMS).
No downloaded audio, external TTS, recordings or model files are bundled.
"""
import array, json, math, pathlib, subprocess, wave
ROOT=pathlib.Path(__file__).resolve().parents[1]
RATE=16000
WORDS=['Love','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty','Twenty-one','Twenty-two','Twenty-three','Twenty-four','Twenty-five','Twenty-six','Twenty-seven','Twenty-eight','Twenty-nine','Thirty']
TOKENS={f'n{i}':f'{w}.' for i,w in enumerate(WORDS)}
TOKENS.update({f'tie{i}':f'{w} all.' for i,w in enumerate(WORDS)})
TOKENS.update({'service':'Service over.','interval':'Interval.','changeEnds':'Interval. Change ends.','gamePoint':'Game point.','matchPoint':'Match point.','yourGame':'Game. Your side wins.','rivalGame':'Game. Rival side wins.','yourMatch':'Match. Your side wins.','rivalMatch':'Match. Rival side wins.'})

def token_pcm(text):
    raw=subprocess.check_output(['ffmpeg','-loglevel','error','-f','lavfi','-i',f'flite=voice=rms:text={text}','-af','highpass=f=90,lowpass=f=6200,atempo=1.04','-ar',str(RATE),'-ac','1','-f','s16le','-'])
    pcm=array.array('h');pcm.frombytes(raw)
    hop=RATE//100
    rms=[math.sqrt(sum(v*v for v in pcm[i:i+hop])/max(1,len(pcm[i:i+hop]))) for i in range(0,len(pcm),hop)]
    active=[i for i,v in enumerate(rms) if v>160]
    if not active:raise ValueError(text+' empty speech')
    pcm=pcm[max(0,(active[0]-3)*hop):min(len(pcm),(active[-1]+5)*hop)]
    peak=max(abs(v) for v in pcm);energy=math.sqrt(sum(v*v for v in pcm)/len(pcm));scale=min(23500/peak,5000/energy)
    fade=RATE//90
    for i,v in enumerate(pcm):pcm[i]=int(v*scale*min(1,i/fade,(len(pcm)-1-i)/fade))
    return pcm

bank=array.array('h');manifest={'version':1,'sampleRate':RATE,'voice':'CMU Flite RMS','clips':{}}
for key,text in TOKENS.items():
    data=token_pcm(text)
    manifest['clips'][key]={'start':len(bank),'frames':len(data),'text':text}
    bank.extend(data);bank.extend([0]*(RATE//30))
manifest['frames']=len(bank)
with wave.open(str(ROOT/'assets/umpire-score-bank.wav'),'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(RATE);f.writeframes(bank.tobytes())
(ROOT/'assets/umpire-score-bank.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
print(f'{len(TOKENS)} clips; duration {len(bank)/RATE:.2f}s; {len(bank)*2+44} bytes')

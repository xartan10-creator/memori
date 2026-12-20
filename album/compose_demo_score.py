"""Original Memori demo score, generated with FluidSynth and TimGM6mb.
Requires libfluidsynth3 + timgm6mb-soundfont and ffmpeg. No existing song is used.
TimGM6mb: Tim Brechbill / David Bolton, GPL-2, as packaged in Debian.
This creates the two synced demo soundtrack cues; production soundtrack approval is separate.
"""
from ctypes import CDLL, c_void_p, c_int, c_char_p, c_double, POINTER, c_short
import numpy as np, wave, tempfile, subprocess
from pathlib import Path
lib=CDLL('libfluidsynth.so.3')
def bind(name,args,rest=c_int):
    f=getattr(lib,name);f.argtypes=args;f.restype=rest;return f
newset=bind('new_fluid_settings',[],c_void_p)
setnum=bind('fluid_settings_setnum',[c_void_p,c_char_p,c_double])
setint=bind('fluid_settings_setint',[c_void_p,c_char_p,c_int])
newsynth=bind('new_fluid_synth',[c_void_p],c_void_p)
load=bind('fluid_synth_sfload',[c_void_p,c_char_p,c_int])
select=bind('fluid_synth_program_select',[c_void_p,c_int,c_int,c_int,c_int])
on=bind('fluid_synth_noteon',[c_void_p,c_int,c_int,c_int])
off=bind('fluid_synth_noteoff',[c_void_p,c_int,c_int])
cc=bind('fluid_synth_cc',[c_void_p,c_int,c_int,c_int])
write=bind('fluid_synth_write_s16',[c_void_p,c_int,c_void_p,c_int,c_int,c_void_p,c_int,c_int])
dele=bind('delete_fluid_synth',[c_void_p],None)
dels=bind('delete_fluid_settings',[c_void_p],None)
RATE=32000
def score(final=False):
    e=[]
    def control(t,ch,num,val):e.append((t,0,ch,num,val))
    def note(t,ch,n,v,d):
        e.append((t,2,ch,n,v));e.append((t+d,1,ch,n,0))
    def notes(t,ch,ns,v,d):
        for i,n in enumerate(ns):note(t+i*.021,ch,n,max(1,v-(i%3)*3),d-i*.021)
    def piano(t,chord,mel,vol=57,beat=.54):
        root,third,fifth,top=chord
        note(t,0,root,vol-7,beat*3.3)
        pattern=[fifth,third,top,fifth,third,top]
        for i,n in enumerate(pattern):note(t+.16+i*beat,0,n,vol-(i%3)*4,beat*1.65)
        for offst,n in enumerate(mel):
            if n is not None:note(t+.27+offst*beat*1.35,0,n,vol+7-offst*2,beat*2.0)
    chords=[[50,66,57,69],[47,62,54,66],[43,59,50,62],[45,61,52,64],
            [42,57,49,61],[47,62,54,69],[43,62,55,66],[45,61,52,67]]
    motifs=[[74,None,76,78],[76,74,71,None],[69,None,71,74],[73,71,69,None],
            [69,73,74,None],[76,None,78,76],[74,71,None,69],[71,73,74,None]]
    if not final:
        # Twelve soft, four-second measures, with a subtle string bed.
        for b in range(10):
            t=b*4;ch=chords[b%8];piano(t,ch,motifs[b%8],55+(b%4)*2,.56)
            low=ch[0];notes(t,1,[low,low+12,ch[2]+12,ch[1]],37+(b%4)*2,3.88)
            control(t,1,11,56+(b%4)*5);control(t+2.4,1,11,68+(b%4)*4)
        total=40
    else:
        # Exact emotional crest at 11.4s. Opening suspension, crescendo, broad D major resolution, tender coda.
        for ch in [1,2,3,4]:control(0,ch,11,38)
        build=[(0,[47,62,54,66],[71,None,74,76]),(3.1,[43,59,50,62],[74,None,76,78]),
               (6.1,[45,62,52,67],[76,78,81,None]),(9.0,[45,61,52,69],[79,81,85,None])]
        for k,(t,ch,motif) in enumerate(build):
            piano(t,ch,motif,56+k*5,.43)
            notes(t,1,[ch[0],ch[0]+12,ch[1],ch[2]+12,ch[3]],52+k*6,3.15)
            notes(t+.1,2,[ch[0]-12,ch[0]],44+k*6,3.00)
            notes(t+.25,3,[ch[1]+12,ch[3]+12],43+k*6,2.7)
            for j in range(9):
                control(t+j*.31,1,11,min(118,48+k*13+j*4))
                control(t+j*.31,3,11,min(116,28+k*16+j*4))
                control(t+j*.31,2,11,min(110,38+k*13+j*3))
        # The mosaic becomes clear on this chord: piano, strings, cello and a gentle orchestral accent.
        notes(11.4,0,[38,50,57,62,66,69,74,78,81],89,4.1)
        notes(11.4,1,[50,57,62,66,69,74,78],79,5.1)
        notes(11.4,2,[38,50,57],78,4.9)
        notes(11.4,3,[66,69,74,78,81],74,5.0)
        notes(11.42,4,[62,69,74,78],55,2.2)
        for c in [1,2,3,4]:control(11.35,c,11,118);control(14.7,c,11,80);control(16.2,c,11,32)
        for t,n in [(12.52,81),(13.45,78),(14.33,76),(15.12,74)]:note(t,0,n,70,1.65)
        piano(17,[47,62,54,66],[74,None,71,None],52,.58)
        notes(17,1,[47,54,62,66],42,3.5);control(17,1,11,46)
        piano(21,[50,66,57,69],[69,None,74,None],47,.61)
        notes(21,1,[50,57,62,66],40,4.0);control(21,1,11,40)
        note(25,0,74,44,1.9);note(25,0,50,39,1.9)
        total=28
    return sorted(e),total
def render(final):
    settings=newset();setnum(settings,b'synth.sample-rate',RATE);setnum(settings,b'synth.gain',.30)
    setint(settings,b'synth.reverb.active',1);setint(settings,b'synth.chorus.active',1)
    synth=newsynth(settings);sf=load(synth,b'/usr/share/sounds/sf2/TimGM6mb.sf2',1);assert sf>=0
    for ch,prog,pan,vol in [(0,0,63,98),(1,48,46,88),(2,42,60,80),(3,49,82,84),(4,46,72,70)]:
        select(synth,ch,sf,0,prog);cc(synth,ch,7,vol);cc(synth,ch,10,pan);cc(synth,ch,91,69);cc(synth,ch,93,16)
    events,duration=score(final);out=np.zeros((int(duration*RATE),2),dtype=np.int16);pos=0
    for t,kind,ch,a,b in events+[(duration,3,0,0,0)]:
        target=min(len(out),round(t*RATE))
        if target>pos:
            ptr=out[pos:target].ctypes.data_as(c_void_p);write(synth,target-pos,ptr,0,2,ptr,1,2);pos=target
        if kind==0:cc(synth,ch,a,b)
        elif kind==1:off(synth,ch,a)
        elif kind==2:on(synth,ch,a,b)
    dele(synth);dels(settings)
    data=out.astype(np.float32)/32768.
    fade=int(RATE*(1.05 if final else .32));data[-fade:]*=np.linspace(1,0,fade)[:,None];data[:RATE//15]*=np.linspace(0,1,RATE//15)[:,None]
    return data
if __name__=='__main__':
    path=Path(__file__).parent
    body,final=render(False),render(True)
    peak=max(np.max(abs(body)),np.max(abs(final)));gain=.82/peak
    # Preserve the musical dynamics of the reveal instead of normalizing both cues separately.
    for name,data in [('cinema-body',body),('cinema-finale',final)]:
        pcm=np.int16(np.clip(data*gain,-.99,.99)*32767)
        with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
            with wave.open(tmp.name,'wb') as w:w.setnchannels(2);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(pcm.tobytes())
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',tmp.name,'-codec:a','libmp3lame','-b:a','80k',str(path/(name+'.mp3'))],check=True)
        print(name, 'peak',round(float(np.max(abs(data*gain))),3))

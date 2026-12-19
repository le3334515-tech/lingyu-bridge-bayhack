"""Sync original music and Foley to the 57.52 second cut. No external samples."""
import numpy as np
from pathlib import Path
from scipy.io import wavfile
from scipy import signal

p=Path('.engine')
fps=25
duration=1438/fps
sr,track=wavfile.read(p/'river.wav')
n=round(sr*duration)
mix=track[:n].astype(np.float32)*(.77/32768)
time=np.arange(n)/sr
rng=np.random.default_rng(12019)
fx=np.zeros_like(mix)
notes=[]
def add(start,samples,pan):
    i=round(sr*start)
    x=samples[:n-i].reshape(-1,1)
    fx[i:i+len(x)]+=x*np.array([np.sqrt((1-pan)*.5),np.sqrt((1+pan)*.5)])

def grain(s,length,level,center,pan):
    t=np.arange(round(sr*length))/sr
    band=signal.butter(2,[center*.47,center*1.61],btype='bandpass',output='sos',fs=sr)
    wind=signal.sosfilt(band,rng.normal(size=len(t)))
    wind=wind/(np.std(wind)+.00003)
    add(s,.42*level*wind*np.minimum(1,t/.013)*np.exp(-6*t/length),pan)

def pluck(s,f,level=.095,length=1.5,pan=0,metal=False,slide=.015):
    t=np.arange(round(sr*length))/sr
    z=t+slide*.039*(1-np.exp(-t/.039))
    attack=np.clip(t/.006,0,1)
    spectra=[(1,1),(2.003,.32),(3.004,.116),(4.01,.05)] if not metal else [(1,1),(2.008,.2),(2.77,.14),(4.13,.09),(5.27,.035)]
    body=sum(a*np.sin(2*np.pi*f*m*z)*np.exp(-6.4*np.sqrt(m)*t/length) for m,a in spectra)
    add(s,body*attack*level,pan)
rate,drops=wavfile.read('public/sound/stone.wav')
assert rate==sr
def water(s,pan=0):
    add(s,drops*(.58/32768),pan)
def paper(s,pan=0):
    grain(s,.3,.078,2850,pan-.1)
    grain(s+.09,.25,.062,3550,pan+.15)
def foot(s,pan):
    grain(s,.27,.098,952,pan)
    pluck(s,123.47,.048,.24,pan,slide=.16)
def light(s):
    for i,f in enumerate([293.665,440,587.33,880,1174.66]):
        pluck(s+i*.089,f,.15/(1+i*.45),3.4-i*.18,-.5+i*.25,True)
def tea(s):
    pluck(s,839,.088,.96,.36,True)
    pluck(s+.015,1598,.052,.66,.4,True)
    grain(s,.13,.054,1233,.35)

pluck(.24,440,.11,1.39,-.32)
pluck(1.65,293.66,.154,2.15,.26)
for i in range(5):foot(5.94+i*.42,-.42 if i%2==0 else .46)
paper(8.08,-.5);grain(9.05,.15,.09,2005,-.56)
pluck(9.69,587.33,.075,1.28,-.3,True)
paper(11.14,-.34)
water(11.713,-.25)
grain(12.45,1.35,.047,1135,0)
for i in range(4):grain(12.91+i*.051,.43,.059,2325,.38*(i-1.5))
# Relative times of the interactions in the original capture, with the privacy
# screen prolonged and the two-shore insert after the reveal.
def at(t):return 14.4+t+(1.2 if t>=5.56 else 0)+(5.56 if t>=13.04 else 0)
paper(at(.36),-.4);water(at(1.21),-.51)
for t in [3.73,4.19,4.47,4.76,10.32,10.61,10.86]:
    pluck(at(t),440 if t<5 else 587.33,.07,.52,-.22,True)
paper(at(5.02));pluck(at(5.13),587.33,.071,1.5,.17,True)
paper(at(6.14),.25);paper(at(6.64))
water(at(7.01),-.36);water(at(7.13),.36)
pluck(at(11.53),587.33,.106,2.5,0,True)
water(28.83,-.51);water(28.96,.51)
paper(at(13.88));pluck(at(14.3),293.66,.128,2.54,-.3)
paper(at(17.55));light(at(18.19))
water(at(21.68),-.37);water(at(21.82),.4)
light(at(22.44))
tea(49.87)
grain(51.28,.36,.071,826,-.3)
light(51.64)
pluck(54.46,440,.097,2.37,-.2)
pluck(55.01,293.665,.137,2.3,.14)
# Very short stereo room for the diegetic sounds.
for ch in (0,1):
    age=np.arange(round(sr*1.05))/sr
    tail=rng.normal(size=len(age))*np.exp(-age*6.82)
    tail[:780]=0
    wet=signal.oaconvolve(fx[:,ch],tail/np.linalg.norm(tail),mode='full')[:n]
    fx[:,ch]+=.14*wet
level=np.ones_like(time)
for when in (11.71,28.88,43.5,51.64):
    level-=.31*np.exp(-.5*((time-when)/.44)**2)
mix=mix*level[:,None]+fx
mix=.99*np.tanh(mix*1.32)
fade=np.minimum(np.clip(time/.41,0,1),np.clip((duration-time)/1.62,0,1))
mix*=np.sin(.5*np.pi*fade)[:,None]
out=p/'rushes'
out.mkdir(exist_ok=True)
wavfile.write(out/'mix.wav',sr,(mix*32767).astype(np.int16))
print('duration',duration,'peak',np.max(abs(mix)),'rms',np.sqrt(np.mean(mix**2)))

"""桥上听雨. Original electro-acoustic miniature for the garden.
Run from project root with numpy + scipy. Makes a seamless stereo master, no samples.
"""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile
import sys
out = Path(sys.argv[1] if len(sys.argv)>1 else '.engine')
out.mkdir(exist_ok=True)
rng = np.random.default_rng(281219)
sr=44100
beat=60/72
measure=3*beat
count=40
period=measure*count
samples=round(period*sr)
length=samples+sr*12
music=np.zeros((length,2),np.float32)
returns=np.zeros_like(music)
tr=np.arange(sr*12)/sr
def f(no):
 return 440*2**((no-69)/12)
def noise(n,l,h):
 return signal.sosfilt(signal.butter(2,[l,h],fs=sr,btype='band',output='sos'),rng.normal(0,1,n))
def add(x,s,level=1,pan=0,room=.19):
 off=round(max(0,s)*sr)
 for ch,g in enumerate([np.sqrt(.5-.5*pan),np.sqrt(.5+.5*pan)]):
  delay=round((1+pan if ch==0 else 1-pan)*.000245*sr)
  pos=off+delay
  music[pos:pos+len(x),ch]+=x*level*g
  returns[pos:pos+len(x),ch]+=x*level*g*room
def pluck(s,no,g=.6,pan=-.22,bend=0,damp=1,nail=.2):
 tone=f(no); d=min(7.6,(2.65+275/tone)*damp)
 t=tr[:round(sr*d)]
 detune=rng.normal(0,.0005)
 bendcurve=bend*np.clip(np.minimum((t-.16)/.27,(1.11-t)/.37),0,1)
 freq=tone*(1+detune+.006*np.exp(-t/.036)+.00034*np.sin(t*31))*2**(bendcurve/12)
 phase=2*np.pi/sr*np.cumsum(freq)
 vel=(1-np.exp(-t/.0037))*np.exp(-t*4.6/d)
 x=np.zeros_like(t)
 pos=rng.uniform(.126,.208)
 for harmonic in range(1,14):
  a=harmonic*np.sqrt(1+.000095*harmonic**2)
  w=(np.sin(harmonic*pos*np.pi)/(np.sin(pos*np.pi)*harmonic**1.51))
  w*=.83+.32*np.sin(1.71*harmonic)**2
  x+=w*np.sin(phase*a+rng.uniform(-.2,.23))*np.exp(-t*harmonic*.52)
 x+=.15*np.sin(phase*1.0021+.37)*np.exp(-t*.71)
 x+=.023*noise(len(t),1200,6200)*np.exp(-t*17)
 x+=nail*noise(len(t),650,4100)*np.exp(-t*100)
 x+=.055*np.sin(2*np.pi*174*t)*np.exp(-t*56)
 add(x*vel,s,g*.34,pan,.42)
def flute(s,no,d,g=.47,pan=.26,attack=-.52):
 t=tr[:round(sr*(d+.21))]
 vig=np.clip((t-.22)*3.4,0,1)
 env=(1-np.exp(-t/min(.07,d*.19)))**1.5 * np.clip(1-(t-(d-.1))/.23,0,1)**1.5
 env*=.85+.12*np.cos(t*5.2)+.045*np.sin(t*23)
 cents=attack*100*np.exp(-t/.063)+vig*11*np.sin(2*np.pi*(4.76*t+.073*t*t))-.07*100*np.clip((t-d+.13)/.18,0,1)
 phase=2*np.pi/sr*np.cumsum(f(no)*2**(cents/1200))
 x=env*(np.sin(phase)+.18*np.sin(2*phase+.12)+.077*np.sin(3*phase+.4)+.016*np.sin(4*phase)+.006*np.sin(6*phase))
 x+=.086*noise(len(t),1050,5400)*env+.11*noise(len(t),400,3200)*np.exp(-t/.066)
 add(x,s,.255*g,pan,.5)
def bowed(s,no,d,g=.1,pan=.1):
 t=tr[:round(sr*d)]
 env=np.sin(np.pi*t/d)**1.49
 freq=f(no)*(1+.00154*np.sin(t*28+.4)+.0008*np.cos(t*5.2))
 ph=np.cumsum(freq)*2*np.pi/sr
 x=np.zeros_like(t)
 for j in range(1,7):
  x+=np.sin(j*ph+rng.uniform(0,3)+.09*np.sin(t*4*j))*j**-1.39
 x+=.043*noise(len(t),350,5000)
 add(env*x,s,.25*g,pan,.47)
def motif(m,notes,pan=-.19,g=.62):
 for a,b,*c in notes:
  pluck((m*3+a)*beat+rng.uniform(-.019,.019),b,g*(c[0] if c else 1),pan+rng.uniform(-.07,.07),c[1] if len(c)>1 else 0)
def breath(m,notes,g=.39):
 for a,b,d,*l in notes:
  flute((m*3+a)*beat,b,d*beat,g*(l[0] if l else 1),.31,l[1] if len(l)>1 else -.6)
def run(m,pos,notes,g):
 for i,no in enumerate(notes):
  pluck(m*measure+pos*beat+i*.066+rng.uniform(-.005,.005),no,g*(1-i*.055),-.55+i*.11,0,.66)
# First four bars: a private thought. The rests carry the sound of the shore.
motif(0,[(.07,50,.5),(.32,62,.95),(1.58,64,.52),(2,69,.82),(3.55,71,.56,-.35),(4.6,69,.47),(6,55,.54),(6.22,67,.73),(7.94,64,.49),(8.49,62,.35),(9.32,57,.36)])
motif(3,[(1.44,74,.38),(1.96,76,.23),(2.52,69,.32)],.3,.46)
# A voiced answer in bars 5–12. Two independent lines, never a vocal.
bass=[50,47,43,45,50,47,43,50, 47,43,50,45,47,43,45,50,
      43,50,47,45,43,50,45,45, 50,47,43,45,50,43,45,50, 43,47,45,50]
for j,no in enumerate(bass):
 m=4+j
 g=.42 if m<12 else .46 if 18<m<34 else .29
 if m in [14,15,26,36,38]: continue
 pluck(m*measure+rng.normal(0,.013),no,g,-.34,0,1.65)
 if m%4!=3:
  pluck(m*measure+beat*.92,no+7,.26,.12,0,.83)
 if m in [6,8,11,16,17,20,21,23,24,27,28,29,30,31,32,34]:
  bowed(m*measure,no+12,4.25,.128 if m<28 else .154,-.52)
  bowed(m*measure+.04,no+19,4.6,.069,.48)
motif(4,[(.22,62),(1.48,64,.6),(2,69,.85),(3.44,71,.75),(4,74,.9),(5.55,71,.48),(6.25,69,.69),(7.02,67,.43,.42),(8.4,64,.68),(10.6,62,.35)])
breath(7,[(1.8,69,.53,.74), (2.42,71,.44,.79), (3.02,74,1.78), (5.1,76,.75,.83), (6,74,.72), (6.86,71,1.27,.9), (8.27,69,.4,.85), (9.01,67,1.45,.79),(10.7,64,.58,.72),(11.5,62,1.96,.82)])
motif(8,[(.5,57,.58),(1.82,62,.42),(2.52,64,.36),(4,62,.64),(5.51,57,.38),(6.36,59,.61),(8.21,62,.59),(10.2,57,.49)],-.37,.49)
# Inversion; a small quiet spot, then two ripples meet.
motif(12,[(.02,71,.98),(1.24,69,.71),(1.82,67,.57),(2.33,64,.38),(3.06,62,.72),(4.59,59,.65),(5.4,57,.47),(7.22,62,.47),(8.76,69,.27),(10.45,74,.26)],-.04,.53)
motif(16,[(.42,62,.66),(1.18,64,.56),(1.64,67,.8),(2.45,69,.69),(3.02,74,.9),(4.67,71,.6),(5.04,67,.55),(6.53,69,.67),(7.53,64,.63),(8.45,62,.56),(10.47,59,.4)],-.4)
breath(16,[(1,71,1.57,.67),(3.43,69,1.52,.71),(5.17,67,.68,.56),(6.1,64,.89,.62),(7.1,62,2.67,.65)],.32)
motif(20,[(.3,59),(1.06,62,.64),(2,67,.73),(3.28,69,.6),(4.15,71,.7),(5.43,74,.47),(6.06,76,.8),(7.6,74,.49),(8.25,71,.72),(9.24,69,.8,.16)],-.42,.58)
breath(21,[(.54,62,.8), (1.52,64,.47), (2.01,67,1.49), (3.85,64,.63), (4.48,69,1.01,.96), (5.7,71,.42,.74), (6.24,74,2.16,.83)],.33)
run(23,2.24,[50,57,62,64,69,74,76],.38)
motif(24,[(0,71,.94),(1.07,74,.85),(1.74,76,.54),(2.56,74,.68),(3.43,69,.93),(5.14,62,.47),(6.83,64,.3),(8.68,69,.39)],.07,.61)
# The lantern. The opening phrase comes back a fifth higher, then yields to the low strings.
breath(27,[(1.41,69,.45,.6),(1.96,71,.49,.88),(2.66,74,1.85),(4.75,76,.68,.98),(5.46,79,.94,.77),(6.62,76,.46),(7.28,74,1.71,.89),(9.31,71,1.47,.77),(10.96,69,.69,.8),(11.77,67,1.3,.84)])
motif(28,[(.09,62,.96),(1.44,64,.46),(2.07,69,.69),(3.2,71,.64),(4.28,69,.58),(5.25,64,.48),(6.13,67,.85),(6.65,71,.61),(7.53,74,.72),(8.25,69,.68),(9.34,64,.64),(10.62,62,.39)],-.35,.61)
run(31,2.4,[76,74,71,69,64],.36)
motif(32,[(.1,62,.79),(1.74,59,.63),(2.23,62,.48),(3.32,67,.73),(4.62,64,.6),(5.45,62,.39),(6.21,57,.5),(7.13,64,.62),(8.24,69,.6),(9.13,62,.69,.16)],-.17,.56)
breath(32,[(1.38,74,1.54,.77),(3.61,71,1.32,.69),(5.06,69,.61,.81),(5.9,67,1.04,.88),(7.32,64,1.57,.75),(9.08,62,1.71,.68)],.31)
motif(36,[(.62,74,.66),(1.84,69,.49),(2.55,67,.42,.27),(3.23,64,.5),(5.66,62,.45),(7.45,57,.43),(9.04,50,.52),(9.45,62,.51),(10.5,69,.25)],.06,.48)
# Convolution tail wraps across the join so the beginning isn't unnaturally dry.
for ch in [0,1]:
 t=tr[:round(4.7*sr)]
 ir=noise(len(t),120,6250)*np.exp(-t*1.77)*np.clip((t-.009)/.021,0,1)
 ir/=np.linalg.norm(ir)
 for when,a in [(0.045,.56),(.131,.34),(.191,.31),(.28,.19)]:
  ir[int(sr*(when+ch*.009))]+=a
 wet=signal.fftconvolve(ir,returns[:,ch]+.15*returns[:,1-ch])[:length]
 music[:,ch]+=wet*.86
music[:length-samples]+=music[samples:]
mix=music[:samples].copy()
for ch in [0,1]:
 # Bed of filtered rippling water.
 breeze=noise(samples,166,2570)
 v=np.arange(samples)/sr
 mix[:,ch]+=breeze*.0031*(.65+.26*np.sin(v*.8+ch)+.18*np.cos(v*1.21))
 for s in [1.55,7.2,10.74,20.71,30.28,36.14,36.58,42.1,62.55,67.24,82.31,92.62,94.09]:
  off=int(sr*(s+rng.random()*.06));x=tr[:int(sr*.4)]
  bubble=np.sin(2*np.pi*(x*rng.uniform(415,560)+1010*x**2))*np.exp(-x*19)*np.clip(x/.006,0,1)
  mix[off:off+len(x),ch]+=bubble*.012
mix=np.tanh(mix*1.2)
mix*=.87/np.max(np.abs(mix))
wavfile.write(out/'river.wav',sr,(mix*32767).astype(np.int16))
print('seconds',period,'rms',np.sqrt(np.mean(mix**2)))


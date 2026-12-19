"""Small pebble, single drop. Generates a mono PCM sample for the game and film."""
import numpy as np
from pathlib import Path
from scipy import signal
from scipy.io import wavfile

rng=np.random.default_rng(315)
sr=44100
audio=np.zeros(round(sr*.69),float)
def spray(start,tau,hz,hi,level,attack):
    i=round(sr*start)
    t=np.arange(len(audio)-i)/sr
    b=signal.butter(3,[hz,hi],fs=sr,btype='bandpass',output='sos')
    x=signal.sosfilt(b,rng.normal(size=len(t)))
    env=np.minimum(t/attack,1)*np.exp(-t/tau)
    audio[i:]+=level*env*x
def bubble(start,hz,level,tau,glide):
    i=round(sr*start)
    t=np.arange(len(audio)-i)/sr
    env=level*(1-np.exp(-t/.001))*np.exp(-t/tau)
    angle=2*np.pi*hz*(t+glide*(t-.007*(1-np.exp(-t/.007))))
    audio[i:]+=env*(np.sin(angle)+.11*np.sin(2*angle))
spray(.002,.064,260,2800,.48,.003)
spray(.006,.027,3450,9920,.19,.003)
spray(.026,.102,510,5750,.117,.018)
spray(.004,.048,106,720,.39,.004)
bubble(.005,198,.37,.029,.13)
bubble(.018,401,.43,.018,.078)
bubble(.056,745,.26,.021,.19)
bubble(.089,1362,.155,.012,.105)
bubble(.127,1742,.089,.008,.07)
for i in range(44):
    t=.024+rng.power(.6)*.28
    amp=rng.uniform(.032,.128)*np.exp(-t/.21)
    f=rng.uniform(710,4200)
    bubble(t,f,amp,rng.uniform(.003,.013),rng.uniform(.017,.19))
    spray(t,.009,f,min(9800,f*2.75),amp,.001)
for t,hz in [(.186,1733),(.234,1424),(.315,2135),(.359,1660)]:
    bubble(t,hz,.093*np.exp(-t/.32),.018,.088)
    spray(t,.018,1800,6100,.044,.0025)
audio=.87*(audio/max(abs(audio)))
wavfile.write(Path('public/sound/stone.wav'),sr,(audio*32767).astype(np.int16))


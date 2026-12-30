"""Original stereo foley. Synthesize from impact modes and filtered air, no samples."""
import argparse
import json
import wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[2]/"output/cinema"
RATE = 48000
TAU = 2*np.pi


def clock(duration):
    return np.arange(round(duration*RATE), dtype=float)/RATE


class Room:
    def __init__(self, seconds, seed):
        self.rng = np.random.default_rng(seed)
        self.mix = np.zeros((round(seconds*RATE),2), dtype=float)

    def noise(self, t, lo, hi):
        # Smooth bandpass noise: mechanical rustle rather than a sustained pitch.
        f = np.fft.rfftfreq(len(t), 1/RATE)
        spec = np.fft.rfft(self.rng.standard_normal(len(t)))
        spec *= np.minimum(1, (f/lo)**2) / (1+(f/hi)**4)
        y = np.fft.irfft(spec, n=len(t))
        return y/max(1e-9, np.std(y))

    def lay(self, when, y, pan=0):
        start = round(when*RATE)
        if start < 0:
            if np.ndim(pan):pan = pan[-start:]
            y = y[-start:]
            start = 0
        end = min(len(y)+start, len(self.mix))
        if end<=start:
            return
        y = y[:end-start]
        if np.ndim(pan):pan = pan[:end-start]
        angle = (.5+.5*np.clip(pan,-1,1))*np.pi/2
        self.mix[start:end,0] += y*np.cos(angle)
        self.mix[start:end,1] += y*np.sin(angle)

    def air(self, at, length=.47, level=.04, pan=.52, dark=False):
        t = clock(length)
        x = t/length
        env = (np.sin(np.pi*x)**2)*(.2+.8*x**2)
        close = self.noise(t, 84, 620 if dark else 1850)
        far = self.noise(t, 24, 169)
        movement = (1-x)*far + .63*x*close
        self.lay(at-.62*length,level*movement*env,np.linspace(-pan,pan,len(t)))

    def wood(self, at, weight, pan, level=1, capture=False):
        # Hard initial edge, board flex, inharmonic wood resonance and felt damping.
        t = clock(.65)
        base = (1.14-.22*weight)*self.rng.uniform(.95,1.05)
        attack = 1-np.exp(-t/.00021)
        edge = self.noise(t,890,8900)*np.exp(-t/.0038)
        body = self.noise(t,150,830)*np.exp(-t/.024)
        y = .12*edge + .082*body
        for frequency, amplitude, decay in (
                (96,.186,.064),(196,.213,.046),(387,.161,.023),
                (631,.109,.034),(1139,.139,.012),(2347,.068,.009),(4053,.061,.006)):
            a = self.rng.uniform(.86,1.1)
            phase = TAU*frequency*base*(t+.00024*(1-np.exp(-t/.006)))
            y += a*amplitude*np.sin(phase)*np.exp(-t/decay)
        self.lay(at,attack*y*level,pan)
        self.lay(at+.029,attack*y*.137*level,pan*.62)
        if capture:
            self.lay(at-.086,attack*y*.48*level,-pan*.58)
            self.lay(at+.073,attack*y*.21*level,pan+.06)

    def key(self, at, pan=0, level=.23):
        t = clock(.1)
        rattle = self.noise(t,1750,10700)*np.exp(-t/.0026)
        pulse = np.sin(TAU*1332*t)*np.exp(-t/.005)+.64*np.sin(TAU*3840*t)*np.exp(-t/.0027)
        y = (.61*rattle+.46*pulse)*(1-np.exp(-t/.00009))
        self.lay(at,level*y,pan)
        self.lay(at+.0218,level*y*.56,pan*.85)

    def felt(self, at, length, pan, level):
        t = clock(length)
        env = np.sin(np.pi*t/length)**1.7
        fiber = self.noise(t,500,3600)
        grain = np.maximum(.09,.76+.29*self.noise(t,39,128))
        self.lay(at-length,level*env*grain*fiber,np.linspace(-pan*.5,pan,len(t)))

    def impact(self, at, level):
        t = clock(1.27)
        y = self.noise(t,36,112)*np.exp(-t/.183)
        y += 1.43*np.sin(TAU*(40*t+.985*(1-np.exp(-t/.016))))*np.exp(-t/.136)
        self.lay(at,level*y*(1-np.exp(-t/.008)))

    def dust(self, at, length, level=1, reverse=False):
        # Individual grains bounce on the wood, then scatter across the field.
        # Read each little envelope backwards for the pawn forming in the titles.
        t = clock(.056)
        for _ in range(round(475*length)):
            progress = self.rng.beta(2.8,3.3)
            pan = (.15 + self.rng.uniform(-1,1)*(.13+progress*.7))
            onset = at + length * (1-progress if reverse else progress)
            k = self.rng.uniform(1340,7340)
            attack = 1-np.exp(-t/.00016)
            lifetime = self.rng.uniform(.001,.006)
            sound = np.sin(TAU*k*t) + .47*np.sin(TAU*1.631*k*t)
            sound += .62*self.rng.standard_normal(len(t))
            grain = sound*attack*np.exp(-t/lifetime)*level*self.rng.uniform(.002,.023)
            for bounce in range(3):
                delta = self.rng.uniform(.026,.063)*bounce
                if reverse:
                    self.lay(onset-delta-len(t)/RATE,grain[::-1],pan)
                else:
                    self.lay(onset+delta,grain,pan)
                grain *= .39
        x = clock(length)
        self.lay(at,.014*level*self.noise(x,1200,4960)*np.sin(np.pi*x/length)**2,
                 np.linspace(.72,-.29,len(x)) if reverse else np.linspace(-.3,.74,len(x)))

    def write(self, path):
        # Short stereo early reflections plus low room air, faded at both edges.
        dry = self.mix.copy()
        for delay, amount in ((.019,.105),(.037,.068),(.063,.042),(.103,.03),(.151,.016),(.226,.009)):
            n = round(delay*RATE)
            self.mix[n:] += amount*dry[:-n,::-1]
        del dry
        for i in range(0,len(self.mix),RATE*4):
            t=clock(4.2)
            for pan in (-.73,.73):
                self.lay(i/RATE-.1,.00145*self.noise(t,41,386)*np.minimum(1,np.minimum(t,4.2-t)/.1),pan)
        ramp = round(RATE*.29)
        self.mix[:ramp] *= np.linspace(0,1,ramp)[:,None]
        self.mix[-ramp:] *= np.linspace(1,0,ramp)[:,None]
        # Gently compress the close transients while keeping their stereo image.
        audio = np.tanh(self.mix*4.55)
        audio *= .807/max(np.max(np.abs(audio)),.001)
        pcm = np.round(32767*audio).astype('<i2')
        with wave.open(str(path),'wb') as wav:
            wav.setparams((2,2,RATE,0,'NONE','not compressed'))
            wav.writeframes(pcm.tobytes())
        print(path.name, len(pcm)/RATE,'s, peak',round(20*np.log10(np.abs(audio).max()),2),
              'dBFS, rms',round(10*np.log10(np.mean(audio**2)),2),'dBFS')


def passing(beats):
    room = Room(beats['duration'],91227)
    step, capture = beats['contacts']
    room.air(.93,2.43,.107,.71,True)
    room.dust(.04,2.66,.83,True)
    room.impact(.44,.078)
    room.wood(2.78,.61,.22,.318)
    for at,pan in zip(beats['paper'],(.72,-.67,.76,-.81)):
        room.felt(at+.081,.47,pan,.031)
        room.air(at,.703,.115,pan)
        room.impact(at,.091)
    room.air(4.65,1.293,.061,-.46,True)
    room.wood(4.84,1.28,-.22,.48)
    room.felt(7.91,.66,.32,.024)
    room.wood(8.42,.41,.15,.31)
    room.felt(step,.761,-.13,.025)
    room.key(9.32,.1,.126)
    room.wood(step,.52,.134,.91)
    room.key(step+.19,.22,.125)
    # A clock tick under the question. Leave space for the decision.
    for i in range(3):
        room.key(12.1+i,-.16+i*.16,.15)
    room.air(15.48,.83,.05,.46,True)
    room.dust(15.57,1.19,.59,True)
    for i in range(3):
        room.key(15.68+i*.2,.07+i*.11,.081)
    room.felt(18.82,.73,-.31,.019)
    room.felt(20.19,.54,-.29,.021)
    room.dust(20.12,2.52,1.26)
    room.air(21.5,1.83,.082,.41,True)
    room.wood(capture,.94,.15,1.1)
    room.impact(capture,.145)
    room.air(23.66,.584,.041,-.46)
    room.key(23.93,.28,.17)
    room.key(24.34,-.12,.17)
    room.air(26.86,.77,.052,.37,True)
    room.felt(28.84,1.63,.72,.019)
    room.air(28.27,1.32,.083,.74,True)
    room.air(30.01,1.52,.104,.91)
    room.impact(30.59,.138)
    room.wood(30.59,1.32,.57,.68)
    room.air(32.66,.72,.038,-.51)
    for i,at in enumerate((32.96,33.04,34.29,34.38,35.61)):
        room.key(at,.29+i%2*.28,.157)
    room.air(36.81,1.26,.099,.54,True)
    room.wood(37.14,1.36,.33,.968)
    room.impact(37.14,.198)
    room.felt(38.22,.81,.39,.023)
    room.air(42.42,2.8,.076,-.65,True)
    room.wood(42.06,1.34,.23,.67)
    room.key(42.21,.07,.107)
    room.dust(42.49,2.84,.41)
    room.write(DEST/'passing.wav')


def score(slug, beats):
    if slug=='passing':
        return passing(beats)
    short = slug=='fourth'
    room = Room(beats['duration'],322 if short else 373)
    room.air(1.2,2.31,.115,.76,True)
    room.felt(1.49,.94,.26,.014)
    room.impact(.375,.101)
    room.key(.526,.15,.091)
    for i,at in enumerate(beats['cuts'][1:-1]):
        if at in beats['paper']:
            room.air(at,.583,.127,(-1)**i*.81)
            room.felt(at+.08,.33,.42,.039)
            room.impact(at,.079)
        elif i%2==0:
            room.air(at,.594,.041,.43,True)
    if short:
        for i in range(4):
            room.key(4.18+.093*i,.27*(i-1.5),.095)
        for i,at in enumerate(beats['contacts']):
            room.felt(at-.081,.688,-.21,.024)
            room.wood(at,[1.15,1,.71,1.25][i],.21,[.89,.96,.934,1.24][i])
            room.key(at+.238,.33,.113)
            if i<3:
                room.wood(at+.36,.67,-.24,.186)
        room.air(18.53,1.13,.103,-.74,True)
        room.impact(19.48,.19)
        room.felt(20.44,.71,.51,.019)
        room.key(20.44,.38,.159)
        room.felt(22.41,.74,.51,.022)
        room.key(22.43,.38,.152)
    else:
        weights = [.56,.59,1,.63,.81,.82,.96,.62,1.18,1.26,.86,1.12,1.25]
        pans = [.11,.08,.29,-.13,-.26,.49,-.29,.46,.13,-.075,.33,.115,-.14]
        for i,(at,w,pan) in enumerate(zip(beats['contacts'],weights,pans)):
            strong = i in (8,9,10,12)
            room.felt(at-.06,.435 if i<8 else .747,pan,.018 if i<8 else .029)
            room.wood(at,w,pan,1.1 if strong else .813,i in (8,9,10))
            if i<8:
                room.key(at+.197,pan+.12,.156)
            if strong:
                room.impact(at,.158 if i in (9,12) else .087)
                room.air(at,.849,.073,pan,True)
        room.key(4.67,-.42,.208)
        room.felt(19.31,1.1,-.42,.021)
        room.key(19.31,-.31,.16)
        for i in range(3):
            room.key(25.88+i*.801,(i%2-.5)*.2,.17)
        room.air(29.07,1.65,.068,-.41,True)
        room.key(38.53,.33,.144)
        room.felt(41.31,1.38,.65,.012)
        for i in range(13):
            room.key(40.01+i*.102,.085*(i-6),.054)
        for at in (42.25,44.11,45.68,47.4,49.12,50.53,53.1,53.2,53.3,55.92,
                   57.41,58.81,60.8,62.07,63.59,65.95,68.97,72.56,75.84):
            room.key(at,.31,.154)
        for at in (41.85,47.39,52.89,55.58,60.37,68.73,75.72):
            room.air(at,.561,.057,-.5)
        room.impact(63.55,.112)
        room.wood(76.5,1.1,0,.568)
    end = beats['cuts'][-2]
    room.air(end+1,2.51,.077,-.68,True)
    room.wood(end+.779,1.36,.25,.652)
    room.impact(end+.779,.141)
    room.key(end+1.016,.09,.122)
    room.write(DEST/(slug+'.wav'))


if __name__ == '__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    edits = json.loads((HERE/'beats.json').read_text())
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--film',choices=[*edits,'all'],default='all')
    args = parser.parse_args()
    for name, data in edits.items():
        if args.film in ('all',name):
            score(name,data)

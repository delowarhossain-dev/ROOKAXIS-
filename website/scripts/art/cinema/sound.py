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

    def write(self, path, trim_db=0):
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
        audio *= .807/max(np.max(np.abs(audio)),.001) * 10**(trim_db/20)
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


def castle(beats):
    room = Room(beats['duration'],35107)
    rook, escape = beats['trialContacts']
    king, castle_rook = beats['kingContact'], beats['contacts'][0]

    # Original bowed-glass bed. Independent, slowly beating modes leave the
    # centre free for the dry chess set. Leave real air around the question.
    def glass(at, duration, hz, pan, level, attack=.45):
        t = clock(duration)
        env = np.minimum(1, t/attack)**2 * np.minimum(1, (duration-t)/1.38)**2
        env *= .74+.26*np.sin(1.93*t+.32*hz)
        x = TAU*hz*t + .022*np.sin(TAU*3.3*t)
        vibration = np.sin(x) + .43*np.sin(x*1.003+.27)
        vibration += .27*np.sin(x*2.017) + .114*np.sin(x*3.17+.27)
        vibration += .09*room.noise(t,hz*.75,hz*2.5)
        room.lay(at,level*vibration*env,pan)

    for cue in [(0,7.74,73.42,-.19,.021),(.54,4.51,220.44,.52,.009),
                (2.64,5.82,163.93,-.62,.012),(6.72,4.13,98.0,.27,.019),
                (9.38,5.33,77.78,-.32,.019),(11.79,4.23,233.07,.48,.009),
                (15.24,3.73,103.83,.07,.016),(22.48,5.83,73.42,.2,.026),
                (23.98,5.35,174.61,-.49,.012),(25.97,5.29,293.66,.54,.009),
                (28.56,6.22,116.54,-.08,.018),(31.66,5.35,87.31,.22,.014),
                (35.82,6.42,130.81,-.44,.011),(39.61,5.92,98,.11,.021),
                (41.33,4.75,146.83,.61,.011),(44.71,5.18,73.42,.02,.027),
                (45.89,4.1,220,-.39,.011),(46.96,2.98,329.63,.52,.008)]:
        glass(*cue)
    room.air(1.59,3.32,.071,-.74,True)
    room.impact(.37,.118)
    for j in range(38):
        # The same optical section marks speed up as they cross the stem.
        q=j/38
        room.key(.28+2.94*(.31*q+.69*q*q),.6-.97*q,.015+.045*np.sin(np.pi*q))
    room.felt(3.82,1.58,.34,.017)
    room.air(4.28,.91,.078,-.43)
    room.wood(4.38,1.24,.06,.65)
    room.air(6.21,2.19,.049,.68,True)
    for at,weight,pan,level in [(rook,.76,-.19,.96),(escape,1.23,.46,.86),
                               (king,1.42,.46,1.06),(castle_rook,.94,-.19,1.14)]:
        room.wood(at-.051-.99,weight*.81,-pan,.18)
        room.felt(at,.7,pan,.023)
        room.wood(at,weight,pan,level)
    room.air(8.34,.97,.081,-.57)
    room.air(10.81,.77,.052,.21)
    room.key(11.12,.21,.19)
    room.key(12.61,.53,.18)
    room.air(13.74,.74,.042,.5)
    room.impact(escape,.105)
    # A spring and a pair of backwards impacts accompany the visual rewind.
    for at,pan,weight in [(17.31,-.27,1.23),(18.29,.58,.76)]:
        reverse = Room(1,round(at*100))
        reverse.wood(.06,weight,pan,.47)
        start = round((at-.94)*RATE)
        room.mix[start:start+RATE] += reverse.mix[::-1]
    for j in range(21):
        room.key(16.28+2.06*(j/21)**.83,.54-j*.047,.101-j*.0027)
    room.air(17.49,2.38,.075,-.84,True)
    for at in beats['paper']:
        room.air(at,.61,.103,.75)
        room.impact(at,.078)
        room.key(at-.072,-.69,.147)
        room.key(at+.071,.69,.122)
    for i in range(4):
        room.key(19.26+i,.11*(-1)**i,.187 if i%2 else .139)
    room.air(23.26,1.42,.071,.69,True)
    room.air(25.34,1.27,.107,-.76)
    room.impact(castle_rook,.172)
    room.air(27.81,.84,.063,.17)
    room.key(28.11,.17,.17)
    room.air(28.89,.94,.048,.56)
    room.wood(29.39,1.19,.28,.48)
    room.air(31.91,1.27,.077,.52)
    for j,at in enumerate([32.51,33.14,33.47,33.71,34.0,36.21,36.55,36.89,37.23,40.37,40.76,41.79]):
        room.key(at,.51*np.sin(j*1.21),.131)
    room.air(39.82,.83,.069,-.6)
    room.felt(42.47,.67,.58,.024)
    room.wood(42.57,.88,.24,.446)
    room.air(46.56,1.44,.079,.32,True)
    room.wood(47.04,1.25,-.12,.88)
    room.impact(47.04,.14)
    room.key(47.25,.11,.129)
    room.write(DEST/'castle.wav')


def duet(beats):
    """Two original string voices. Spatial cues follow the black-side camera."""
    room = Room(beats['duration'], 482119)
    check, mute, take = beats['trialContacts']
    jump, = beats['contacts']

    def wire(at, hz, hold, level, pan, strike=.286, stop=.32):
        # A felt hammer excites different partials depending on its point of
        # contact. Stiff wire stretches the upper overtones, the wooden case
        # answers a little later, and the damper can cut a note short.
        t = clock(hold)
        attack = 1-np.exp(-t/.0015)
        end = np.minimum(1, (hold-t)/stop)**2
        y = np.zeros_like(t)
        for n in range(1,18):
            k = hz*n*(1+.000081*n*n)**.5
            phase = TAU*(k*t+.00023*k*(1-np.exp(-t/.012)))
            weight = np.sin(np.pi*n*strike)/(n**1.34)
            mode = np.sin(phase)+.392*np.sin(phase*1.00115+.14)
            y += weight*mode*np.exp(-t*(.562+n*.145))
        tap = room.noise(t,890,6400)*np.exp(-t/.0067)
        y = level*attack*end*(y+.39*tap)
        room.lay(at,y,pan)
        room.lay(at+.0073,y*.24,-.76*pan)
        room.lay(at+.0264,y*.16,-.91*pan)

    def resonance(at, span, hz, level, pan):
        t = clock(span)
        env = np.sin(np.pi*t/span)**1.62
        arc = TAU*hz*t+.14*np.sin(t*4.03)
        tone = np.sin(arc)+.39*np.sin(1.998*arc+.2)+.15*np.sin(3.011*arc)
        room.lay(at,level*env*tone,pan)

    def gear(start, span, count, backwards=False):
        for i in range(count):
            t = i/count
            at = start+span*(t**1.52 if backwards else t)
            room.key(at,(.68-t)*(-1 if backwards else 1),
                     (.025+.022*np.sin(np.pi*t))*(1.56 if i%5==0 else 1))
            if i%3==0:
                room.felt(at+.031,.059,.23,.0067)

    # The visible hammers move in time with their own strings. A separate
    # low bowed resonance bridges camera changes without obscuring a landing.
    lo, hi = 110.0, 276.9
    gear(.07,1.06,6)
    gear(3.12,3.91,17)
    room.air(.34,.62,.037,.37,True)
    wire(.68,lo,4.17,.129,.28)
    room.impact(.68,.049)
    wire(4.01,hi,3.95,.086,-.46,.358)
    room.wood(4.01,.8,-.43,.32)
    room.air(3.13,1.97,.063,-.67,True)
    room.air(8.49,3.58,.057,.91,True)
    room.felt(10.78,.91,.44,.019)
    room.wood(11.61,.81,.32,.33)
    for cue in [
        (0,5.64,55,.021,-.1),(3.16,5.22,82.52,.017,.43),
        (6.86,4.75,65.41,.026,.04),(9.84,4.86,97.91,.019,-.56),
        (11.08,5.53,55,.023,.21),(16.43,4.6,65.41,.015,.42),
        (19.04,3.27,82.52,.025,-.21),(21.32,2.97,51.93,.016,-.3),
        (27.8,5.3,55,.026,.07),(29.75,4.83,103.82,.017,.19),
        (32.18,5.47,82.52,.019,-.51),(35.71,4.8,73.43,.021,.4),
        (39.67,4.18,65.41,.02,-.15),(43.12,3.86,77.82,.016,.4),
        (46.08,6.37,55,.024,.11),(48.49,4.46,110.1,.013,-.42),
        (51.12,4.82,55,.018,-.11)]:
        resonance(*cue)
    room.air(12.77,1.58,.07,-.48)
    room.wood(check,1.06,.13,.93)
    wire(check,lo,mute-check,.137,-.46,.25,.046)
    room.felt(mute,.857,-.29,.032)
    room.wood(mute,1.14,-.26,.88)
    room.key(mute+.127,.35,.107)
    room.air(19.62,.815,.07,.39)
    room.wood(take,1.29,-.37,1.08,True)
    wire(take,lo*1.488,1.57,.12,-.12,.36,.118)
    room.impact(take,.14)
    gear(21.52,2.32,27,True)
    room.air(22.47,2.21,.085,-.76,True)
    room.wood(23.95,.94,.075,.57)
    # Leave space for the viewer's decision. No second note before the answer.
    for i in range(4):
        room.key(24.43+i*1.08, .14*(-1)**i, .069/(1+i*.29))
    room.felt(29.46,.38,.27,.018)
    room.wood(29.48,.84,.1,.25)
    room.air(30.77,2.61,.087,.84,True)
    room.air(31.55,.62,.046,.42)
    room.wood(jump,1.24,.31,1.15)
    room.impact(jump,.132)
    for at,hz,level,pan in [(jump,lo,.132,-.51),(jump,hi,.098,.57),
                           (33.94,lo,.142,-.65),(38.34,hi,.098,.61),
                           (42.69,hi,.106,.44),(44.76,lo,.111,-.43),
                           (48.08,lo,.103,-.59),(48.08,hi,.087,.42),
                           (52.63,lo,.139,.32),(52.63,hi,.084,-.45)]:
        wire(at,hz,3.45 if at!=42.69 else 1.94,level,pan,.341 if hz==hi else .23)
    room.air(35.54,2.92,.056,.84,True)
    room.wood(36.59,.53,.59,.38)
    room.air(39.36,1.72,.053,-.53)
    for i,at in enumerate([42.54,44.65,47.37,47.56,49.67]):
        room.key(at,.44*(-1)**i,.143)
    room.wood(49.69,1.12,.1,.71)
    gear(51.74,2.72,12)
    room.air(51.88,1.92,.059,-.71,True)
    room.impact(52.63,.087)
    # The two sustained strings carry more energy than the short impacts in
    # the other films. Match their integrated level without flattening attacks.
    room.write(DEST/'duet.wav', trim_db=-5)


def score(slug, beats):
    if slug=='duet':
        return duet(beats)
    if slug=='castle':
        return castle(beats)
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

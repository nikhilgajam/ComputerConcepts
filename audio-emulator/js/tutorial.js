/* ============================================================================
   Audio & Music DSP Studio — 18-Lesson Beginner-to-Expert Curriculum
   NO leading numbers in titles, NO quizzes, localStorage progress supported.
   Exports: window.AUDIO_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.AUDIO_TUTORIAL = [
    {
      id: 1,
      level: 'Beginner',
      est: '5 min',
      labView: 'synth',
      labLabel: 'Open Synthesizer Lab',
      title: 'Sound Waves, Oscillators & Classic Waveforms',
      body: `
        <p>Sound is a pressure wave traveling through air. In digital synthesis, an <strong>oscillator</strong> generates a repeating waveform whose <em>frequency</em> sets pitch, <em>amplitude</em> sets loudness, and <em>shape</em> sets timbre.</p>
        <ul>
          <li><strong>Sine:</strong> Pure single frequency with zero overtones — smooth and rounded.</li>
          <li><strong>Triangle:</strong> Only odd harmonics falling off quickly (<code>1/k²</code>) — gentle flute-like warmth.</li>
          <li><strong>Square:</strong> Strong odd harmonics (<code>1/k</code>) — hollow, woody, classic retro lead.</li>
          <li><strong>Sawtooth:</strong> Both even and odd harmonics (<code>1/k</code>) — bright, rich foundation for strings and brass.</li>
        </ul>
        <p>Switch waveforms on the Synthesizer Lab and press keys on the piano keyboard to hear and watch the oscilloscope trace change instantly.</p>`
    },
    {
      id: 2,
      level: 'Beginner',
      est: '6 min',
      labView: 'synth',
      labLabel: 'Shape an ADSR Envelope',
      title: 'Shaping Dynamics with ADSR Envelopes',
      body: `
        <p>A static oscillator sounds like a test beep. Real acoustic instruments evolve over time: a piano hits hard and decays, while a violin swells softly. Synthesizers imitate this with a four-stage <strong>ADSR envelope</strong>:</p>
        <ul>
          <li><strong>Attack:</strong> Time from silence to peak volume after pressing a key.</li>
          <li><strong>Decay:</strong> Time to fall from peak down to the sustained level.</li>
          <li><strong>Sustain:</strong> Steady amplitude (<code>0–100%</code>) held while the key stays down.</li>
          <li><strong>Release:</strong> Fade-out tail after releasing the key.</li>
        </ul>
        <p>Try a <em>pluck</em> (Attack 5 ms, Decay 180 ms, Sustain 0.15, Release 150 ms) versus a <em>pad</em> (Attack 450 ms, Sustain 0.85, Release 900 ms) and inspect the live envelope curve SVG.</p>`
    },
    {
      id: 3,
      level: 'Beginner',
      est: '6 min',
      labView: 'synth',
      labLabel: 'Sweep the Low-Pass Filter',
      title: 'Subtractive Synthesis & Resonant Low-Pass Filters',
      body: `
        <p>Subtractive synthesis starts with a harmonically bright waveform (like a Sawtooth) and carves away upper harmonics using a <strong>low-pass filter</strong> (LPF).</p>
        <ul>
          <li><strong>Cutoff Frequency:</strong> The corner frequency where higher frequencies begin rolling off (−12 dB/octave for a 2-pole biquad).</li>
          <li><strong>Resonance (Q):</strong> Emphasizes frequencies right around the cutoff, creating the classic whistling acid/synth sweep.</li>
        </ul>
        <p>Hold or tap a low note on the keyboard with a Sawtooth wave, then sweep cutoff from <code>4000 Hz</code> down to <code>300 Hz</code> while raising <code>Q</code> to hear the harmonic edge transform.</p>`
    },
    {
      id: 4,
      level: 'Beginner',
      est: '5 min',
      labView: 'theory',
      labLabel: 'Open MIDI & Pitch Lab',
      title: 'MIDI Note Numbers, Pitch & Wavelength',
      body: `
        <p>MIDI represents musical pitches as integers (<code>0–127</code>) instead of frequencies. Moving up <strong>12 semitones</strong> (one octave) doubles the frequency:</p>
        <pre>f(n) = 440 × 2^((n − 69) / 12)   Hz</pre>
        <ul>
          <li><strong>MIDI 69 (A4):</strong> Standard concert tuning reference at <code>440.00 Hz</code>.</li>
          <li><strong>MIDI 60 (C4):</strong> Middle C at <code>261.63 Hz</code> (period ≈ 3.82 ms, wavelength ≈ 1.31 m).</li>
          <li><strong>MIDI 57 (A3):</strong> One octave below A4 at <code>220.00 Hz</code>.</li>
        </ul>
        <p>Use the converter in the Theory Lab to see how low bass notes correspond to multi-meter air wavelengths while treble notes are only centimeters long.</p>`
    },
    {
      id: 5,
      level: 'Beginner',
      est: '7 min',
      labView: 'theory',
      labLabel: 'Compare Intervals & Play Chords',
      title: 'Equal Temperament vs Just Intonation',
      body: `
        <p>Humans perceive consonant intervals as simple integer frequency ratios: <code>2:1</code> (octave), <code>3:2</code> (perfect fifth), and <code>5:4</code> (major third). However, stacking pure fifths never lands cleanly on an exact power of 2.</p>
        <p><strong>12-Tone Equal Temperament (12-TET)</strong> solves this by spacing every semitone identically by <code>2^(1/12) ≈ 1.05946</code>, allowing pianos to play in all 12 keys equally well.</p>
        <ul>
          <li>A 12-TET <strong>Perfect 5th</strong> is only <code>−2.0 cents</code> flat of pure <code>3:2</code>.</li>
          <li>A 12-TET <strong>Major 3rd</strong> is <code>+13.7 cents</code> sharper than pure <code>5:4</code> — audible as gentle shimmering beats on sustained chords.</li>
        </ul>`
    },
    {
      id: 6,
      level: 'Beginner',
      est: '6 min',
      labView: 'theory',
      labLabel: 'Build Scales & Chords',
      title: 'Building Scales, Modes & Seventh Chords',
      body: `
        <p>Scales and chords are fixed patterns of semitone offsets from any root note:</p>
        <ul>
          <li><strong>Major Scale:</strong> <code>[0, 2, 4, 5, 7, 9, 11, 12]</code> — bright, resolved.</li>
          <li><strong>Dorian Mode:</strong> <code>[0, 2, 3, 5, 7, 9, 10, 12]</code> — minor with a jazzy raised 6th.</li>
          <li><strong>Maj7 / Min7 / Dom7:</strong> Four-note extensions powering jazz, lo-fi, and film harmony.</li>
        </ul>
        <p>Select different roots and chord shapes in the Theory Lab, watch the piano keyboard highlight the pattern, and press <strong>Play Chord</strong> or <strong>Arpeggio</strong> to internalize each color.</p>`
    },
    {
      id: 7,
      level: 'Intermediate',
      est: '7 min',
      labView: 'mel',
      labLabel: 'Open Mel Filterbank Lab',
      title: 'Human Hearing & the Perceptual Mel Scale',
      body: `
        <p>Our inner ear (cochlea) does not space pitch perception linearly in Hertz. The gap from <code>200 Hz</code> to <code>400 Hz</code> sounds just as large as <code>2000 Hz</code> to <code>4000 Hz</code> (both one octave).</p>
        <p>The <strong>Mel scale</strong> maps physical frequency into perceptual pitch units:</p>
        <pre>m = 2595 · log₁₀(1 + f / 700)
f = 700 · (10^(m / 2595) − 1)</pre>
        <p>Look at the triangular filterbank SVG in the Mel Lab: filters are tightly packed below <code>1 kHz</code> to preserve fine pitch and vowel cues, and progressively wider above <code>2 kHz</code> where our ear blurs adjacent frequencies.</p>`
    },
    {
      id: 8,
      level: 'Intermediate',
      est: '8 min',
      labView: 'mel',
      labLabel: 'Toggle Linear vs Mel Spectrogram',
      title: 'Short-Time Fourier Transform & Spectrograms',
      body: `
        <p>A single FFT tells you <em>which</em> frequencies exist across an entire recording, but throws away <em>when</em> they happened. The <strong>STFT</strong> slices audio into short overlapping Hann-windowed frames (e.g., 25 ms window, 10 ms hop) and stacks their FFT magnitude spectra left-to-right as a heat map.</p>
        <p>Load the <strong>Speech</strong>, <strong>Chirp</strong>, and <strong>Chord</strong> presets in the Mel Lab. Toggle between <strong>Linear Hz</strong> and <strong>Log / Mel</strong> axis scaling to see how lower musical notes and speech formants expand into rich visual detail.</p>`
    },
    {
      id: 9,
      level: 'Intermediate',
      est: '8 min',
      labView: 'mel',
      labLabel: 'Inspect Speech Formants',
      title: 'Why Speech AI & Whisper Use Log-Mel Features',
      body: `
        <p>Modern Automatic Speech Recognition systems like Whisper compress raw audio into <strong>80- or 128-band Log-Mel spectrograms</strong> before feeding the transformer encoder.</p>
        <ul>
          <li><strong>Mel Filterbanks</strong> reduce hundreds of FFT bins into perceptually spaced bands matching human vowel formants (F1, F2, F3) and fricative energy.</li>
          <li><strong>Log Compression</strong> mirrors human loudness (decibels), preventing loud vowels from drowning out quiet consonants like <code>/s/</code>, <code>/t/</code>, and <code>/f/</code>.</li>
        </ul>`
    },
    {
      id: 10,
      level: 'Intermediate',
      est: '8 min',
      labView: 'pitch',
      labLabel: 'Open Pitch Detection Lab',
      title: 'Pitch Detection via Autocorrelation',
      body: `
        <p>How does a guitar tuner or Auto-Tune detect pitch in real time? The <strong>Autocorrelation Function</strong> slides a signal copy past itself by lag <code>τ</code> samples and measures similarity:</p>
        <pre>R(τ) = Σ x[n] · x[n + τ]      →      f₀ = f_s / τ*</pre>
        <p>At lag <code>τ = 0</code>, similarity is always <code>1.0</code>. As lag increases, similarity drops into a trough and rebounds sharply at the signal's true period <code>τ*</code>. Test both <strong>Pure Tone</strong> and <strong>Harmonic</strong> signals in the Pitch Lab and inspect the green marker at <code>τ*</code>.</p>`
    },
    {
      id: 11,
      level: 'Intermediate',
      est: '8 min',
      labView: 'pitch',
      labLabel: 'Test Missing Fundamental',
      title: 'Avoiding Octave Errors & Sub-Sample Precision',
      body: `
        <p>Real voices and instruments often have weak fundamentals and strong 2nd or 3rd harmonics — a simple FFT peak picker jumps up an octave! Even autocorrelation can misfire on <code>2τ*</code> if a later peak is slightly taller.</p>
        <ul>
          <li><strong>First-Peak Thresholding (YIN-style):</strong> Wait for the first dip below zero, then pick the <em>first</em> peak reaching ≥ 88% of the global maximum.</li>
          <li><strong>Parabolic Interpolation:</strong> Fits a parabola through <code>r[τ−1], r[τ], r[τ+1]</code> to estimate lag with sub-sample precision and single-cent accuracy.</li>
        </ul>`
    },
    {
      id: 12,
      level: 'Intermediate',
      est: '7 min',
      labView: 'comp',
      labLabel: 'Open Compressor Lab',
      title: 'Dynamics Compression & Static Transfer Curves',
      body: `
        <p>Audio signals swing wildly between whisper-quiet tails and loud drum hits. A <strong>compressor</strong> automatically turns down signals exceeding a <strong>Threshold</strong> according to the <strong>Ratio</strong>:</p>
        <pre>For x &gt; T:   y = T + (x − T) / R   (in dB)</pre>
        <p>With <code>Threshold = −18 dB</code> and <code>Ratio = 4:1</code>, an input peak jumping <code>12 dB</code> above threshold exits only <code>3 dB</code> above threshold (<code>9 dB</code> of gain reduction). Raising <strong>Makeup Gain</strong> then brings quiet sustain closer to the loud peaks.</p>`
    },
    {
      id: 13,
      level: 'Expert',
      est: '8 min',
      labView: 'comp',
      labLabel: 'Compare Hard Knee & Limiter',
      title: 'Limiting, Soft Clipping & Loudness (LUFS)',
      body: `
        <p>Setting compression ratio to <code>∞:1</code> turns a compressor into a <strong>brickwall limiter</strong> that prevents output from exceeding a ceiling. A wide <strong>Soft Knee</strong> smooths the transition curve so compression sounds transparent rather than abruptly grabbing transients.</p>
        <p><strong>Crest Factor</strong> (<code>Peak − RMS</code> in dB) shrinks as you compress harder, increasing integrated loudness (measured in K-weighted <strong>LUFS</strong>). Modern streaming platforms normalize around <code>−14 LUFS</code>, rewarding clean dynamics over destructive over-limiting.</p>`
    },
    {
      id: 14,
      level: 'Expert',
      est: '8 min',
      labView: 'eq',
      labLabel: 'Open Parametric EQ Lab',
      title: 'Parametric EQ with RBJ Biquad Filters',
      body: `
        <p>A 3-band parametric equalizer chains three efficient 2-pole IIR <strong>biquad</strong> filters (Low Shelf, Peaking Mid, High Shelf) designed with Robert Bristow-Johnson's classic Audio EQ Cookbook formulas.</p>
        <ul>
          <li><strong>Low Shelf:</strong> Boosts or cuts bass energy uniformly below the corner frequency.</li>
          <li><strong>Peaking Mid:</strong> Surgical bell curve with adjustable center frequency, gain, and width (<code>Q</code>).</li>
          <li><strong>High Shelf:</strong> Adds "air" and brilliance or tames harshness above <code>4–8 kHz</code>.</li>
        </ul>
        <p>Drag the EQ sliders and click <strong>Play Wet Demo</strong> vs <strong>Play Dry</strong> to hear the exact curve you see on screen.</p>`
    },
    {
      id: 15,
      level: 'Expert',
      est: '8 min',
      labView: 'eq',
      labLabel: 'Explore Echo Decay & RT60',
      title: 'Feedback Delay Lines, Comb Echoes & RT60',
      body: `
        <p>A digital <strong>delay line</strong> stores incoming audio in a circular buffer and reads it back <code>D</code> milliseconds later. Feeding a fraction <code>g</code> of the output back into the input produces exponentially decaying echoes:</p>
        <pre>Echo amplitudes:  w,  w·g,  w·g²,  w·g³, ...
RT60 (−60 dB):    T₆₀ = D_ms × (−3 / log₁₀(g))</pre>
        <p>Always keep feedback strictly below <code>1.0</code> so energy decays safely. Stacking dozens of modulated, mutually prime delay lines turns discrete echoes into lush algorithmic reverb.</p>`
    },
    {
      id: 16,
      level: 'Expert',
      est: '7 min',
      labView: 'crush',
      labLabel: 'Open Bitcrusher Lab',
      title: 'Bit Depth, Quantization Noise & Dithering',
      body: `
        <p>Digital audio encodes amplitude with <code>N</code> bits, yielding <code>2^N</code> discrete steps and a theoretical dynamic range of:</p>
        <pre>DR ≈ 6.02 · N + 1.76 dB</pre>
        <p>At <code>16-bit</code> CD quality, DR is <code>98.08 dB</code>. Drop the Bitcrusher down to <code>3–4 bits</code> and watch the smooth sine turn into jagged staircase steps producing gritty harmonic distortion.</p>
        <p>Enabling <strong>TPDF Dither</strong> adds a whisper of triangular random noise (<code>±1 LSB</code>) before quantizing, decoupling error from the signal so harsh distortion becomes smooth, benign white noise.</p>`
    },
    {
      id: 17,
      level: 'Expert',
      est: '6 min',
      labView: 'crush',
      labLabel: 'Calculate PCM Bitrates',
      title: 'Sample-and-Hold Decimation & PCM File Sizing',
      body: `
        <p>Downsampling without an anti-aliasing filter (<strong>sample-and-hold decimation</strong>) holds every <code>K</code>-th sample flat, folding high frequencies back across the baseband for classic crunchy lo-fi/arcade grit.</p>
        <p>For clean uncompressed PCM storage, bitrate scales linearly with sample rate, bit depth, and channel count:</p>
        <pre>CD Quality: 44,100 Hz × 16 bit × 2 ch = 1,411,200 bps = 10.09 MB/min</pre>
        <p>Moving to <code>96 kHz / 24-bit</code> triples disk and memory bandwidth — crucial when designing studio DAWs or embedded recorders.</p>`
    },
    {
      id: 18,
      level: 'Expert',
      est: '7 min',
      labView: 'codecs',
      labLabel: 'Open Codecs & Latency Lab',
      title: 'Audio Pipeline Latency & Modern Codecs',
      body: `
        <p>Real-time audio processes samples in fixed blocks ("buffers"). Total hardware latency is governed by buffer size divided by sample rate:</p>
        <pre>t_buf = (bufferSamples / sampleRate) × 1000 ms   (roundtrip ≈ 2 × t_buf + I/O)</pre>
        <p>Recording musicians aim for <code>64–128 samples</code> (<code>&lt; 6 ms</code> roundtrip); mixing engineers use <code>1024–2048</code> for CPU headroom.</p>
        <p>For delivery, choose <strong>WAV</strong> for editing, <strong>FLAC</strong> for lossless archiving, <strong>AAC/MP3</strong> for universal playback, and <strong>Opus</strong> for ultra-low-latency streaming and real-time voice.</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);

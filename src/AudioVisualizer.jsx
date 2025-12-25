import React, { useEffect, useRef, useState } from 'react';

const AudioVisualizer = () => {
  const [audioFile, setAudioFile] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [useMic, setUseMic] = useState(false);
  const [visualMode, setVisualMode] = useState('waveform'); // 'waveform', 'spectrum', 'bars'
  const [error, setError] = useState('');

  const audioRef = useRef(null);
  const canvasRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const animationRef = useRef(null);
  const micStreamRef = useRef(null);

  const initAudio = (audioElement) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (!analyserRef.current) {
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 2048;
    }

    if (sourceRef.current) {
      sourceRef.current.disconnect();
    }

    if (audioElement && !useMic) {
      sourceRef.current = audioContextRef.current.createMediaElementSource(audioElement);
      sourceRef.current.connect(analyserRef.current);
      analyserRef.current.connect(audioContextRef.current.destination);
    }
  };

  const startMicrophone = async () => {
    try {
      setError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }

      if (!analyserRef.current) {
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 2048;
      }

      if (sourceRef.current) {
        sourceRef.current.disconnect();
      }

      sourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
      sourceRef.current.connect(analyserRef.current);
      
      setUseMic(true);
      startVisualization();
    } catch (err) {
      console.error('Microphone error:', err);
      setError('Microphone access denied or unavailable.');
    }
  };

  const stopMicrophone = () => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
    }
    setUseMic(false);
    stopVisualization();
  };

  const handleFileChange = (e) => {
    setError('');
    if (useMic) {
      stopMicrophone();
    }

    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAudioFile(file);
      
      if (audioRef.current) {
        audioRef.current.src = URL.createObjectURL(file);
        audioRef.current.load();
      }
    }
  };

  const togglePlayPause = () => {
    if (!audioRef.current || !audioFile) return;

    if (audioContextRef.current?.state === 'suspended') {
      audioContextRef.current.resume();
    }

    if (isPlaying) {
      audioRef.current.pause();
      stopVisualization();
    } else {
      if (!sourceRef.current) {
        initAudio(audioRef.current);
      }
      audioRef.current.play();
      startVisualization();
    }
    setIsPlaying(!isPlaying);
  };

  const startVisualization = () => {
    if (!analyserRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);

      const { width, height } = canvas;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      if (visualMode === 'waveform') {
        analyser.getByteTimeDomainData(dataArray);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();

        const sliceWidth = width / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0;
          const y = (v * height) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }

          x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();
      } else if (visualMode === 'spectrum') {
        analyser.getByteFrequencyData(dataArray);
        ctx.fillStyle = '#ffffff';

        const barWidth = (width / bufferLength) * 2.5;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const barHeight = (dataArray[i] / 255) * height;
          ctx.fillRect(x, height - barHeight, barWidth, barHeight);
          x += barWidth + 1;
        }
      } else if (visualMode === 'bars') {
        analyser.getByteFrequencyData(dataArray);
        
        const barCount = 64;
        const step = Math.floor(bufferLength / barCount);
        const barWidth = width / barCount;

        for (let i = 0; i < barCount; i++) {
          const value = dataArray[i * step];
          const barHeight = (value / 255) * height;
          const opacity = 0.3 + (value / 255) * 0.7;
          
          ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
          ctx.fillRect(i * barWidth, height - barHeight, barWidth - 2, barHeight);
        }
      }
    };

    draw();
  };

  const stopVisualization = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      canvas.getContext('2d').scale(window.devicePixelRatio, window.devicePixelRatio);
    }

    return () => {
      stopVisualization();
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (sourceRef.current) {
        sourceRef.current.disconnect();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    if ((isPlaying || useMic) && analyserRef.current) {
      startVisualization();
    }
  }, [visualMode]);

  const VisModeButton = ({ mode, label }) => (
    <button
      onClick={() => setVisualMode(mode)}
      style={{
        background: 'transparent',
        border: visualMode === mode ? '1px solid #ffffff' : '1px solid #3f3f46',
        color: visualMode === mode ? '#ffffff' : '#71717a',
        padding: '0.5rem 1rem',
        borderRadius: '0.25rem',
        fontSize: '0.7rem',
        cursor: 'pointer',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        transition: 'all 0.2s ease',
        fontWeight: 500,
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ minHeight: '100vh', width: '100%', background: '#000000', color: '#ffffff', fontFamily: "'Inter', sans-serif", display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem', boxSizing: 'border-box' }}>
      <div style={{ background: '#0a0a0a', borderRadius: '0.5rem', padding: '2.5rem 2rem', width: '100%', maxWidth: '900px', border: '1px solid #262626' }}>
        
        <h1 style={{ margin: '0 0 0.5rem', fontWeight: 600, fontSize: '1.5rem', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Audio Visualizer
        </h1>
        
        <p style={{ margin: '0 0 2.5rem', color: '#71717a', fontSize: '0.81rem', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Real-time waveform & spectrum analysis
        </p>

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '300px', border: '1px solid #262626', borderRadius: '0.25rem', marginBottom: '2rem', background: '#000' }}
        />

        {/* Visualization Mode */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <VisModeButton mode="waveform" label="Waveform" />
          <VisModeButton mode="spectrum" label="Spectrum" />
          <VisModeButton mode="bars" label="Bars" />
        </div>

        {/* Audio Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
          <input
            type="file"
            accept="audio/*"
            style={{ display: 'none' }}
            id="audio-upload"
            onChange={handleFileChange}
          />
          
          <label
            htmlFor="audio-upload"
            style={{ cursor: 'pointer', padding: '0.75rem 1.5rem', background: 'transparent', color: '#ffffff', borderRadius: '0.25rem', fontWeight: 500, fontSize: '0.81rem', textAlign: 'center', border: '1px solid #3f3f46', textTransform: 'uppercase', letterSpacing: '0.05em' }}
          >
            {audioFile ? audioFile.name : 'Select Audio File'}
          </label>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              onClick={togglePlayPause}
              disabled={!audioFile}
              style={{ flex: 1, padding: '0.9rem', background: audioFile ? '#ffffff' : 'transparent', color: audioFile ? '#000000' : '#3f3f46', border: audioFile ? 'none' : '1px solid #3f3f46', borderRadius: '0.25rem', fontWeight: 600, fontSize: '0.81rem', cursor: audioFile ? 'pointer' : 'not-allowed', textTransform: 'uppercase', letterSpacing: '0.05em' }}
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>

            <button
              onClick={useMic ? stopMicrophone : startMicrophone}
              style={{ flex: 1, padding: '0.9rem', background: useMic ? '#ffffff' : 'transparent', color: useMic ? '#000000' : '#ffffff', border: useMic ? 'none' : '1px solid #3f3f46', borderRadius: '0.25rem', fontWeight: 600, fontSize: '0.81rem', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.05em' }}
            >
              {useMic ? 'Stop Mic' : 'Use Microphone'}
            </button>
          </div>
        </div>

        {error && (
          <div style={{ marginTop: '1rem', color: '#ffffff', background: '#450a0a', padding: '0.75rem 1rem', borderRadius: '0.25rem', fontSize: '0.75rem', border: '1px solid #7f1d1d', textAlign: 'center', textTransform: 'uppercase' }}>
            {error}
          </div>
        )}

        <audio ref={audioRef} style={{ display: 'none' }} />
      </div>

      <footer style={{ marginTop: '3rem', color: '#3f3f46', fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.15em' }}>
        Terminal Logic © {new Date().getFullYear()}
      </footer>
    </div>
  );
};

export default AudioVisualizer;


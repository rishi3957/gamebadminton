#!/usr/bin/env python3
"""Original arena welcome, using the project's existing locally installed
CMU Flite RMS synthetic voice via FFmpeg. No network services or recordings.
See assets/UMPIRE-VOICE-PROVENANCE.md for the voice license.
"""
from pathlib import Path
import subprocess
ROOT=Path(__file__).resolve().parents[1]
TEXT="Welcome to Only Badminton Arena. Please welcome the players to centre court."
# Slightly bright distant PA voice; mild reflections baked into the WAV.
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',
    "flite=voice=rms:text='"+TEXT.replace("'","\\'")+"'",
    '-af','highpass=f=160,lowpass=f=4800,atempo=0.96,acompressor=threshold=0.12:ratio=3:attack=12:release=110,aecho=0.75:0.55:72|148:0.17|0.095',
    '-ar','16000','-ac','1','-c:a','pcm_s16le',str(ROOT/'assets/arena-intro-announcer.wav')],check=True)

#!/usr/bin/env python3
"""Derive compact pelvis-local targets from the MIT-licensed NTHU badminton
skeleton dataset. Inputs are the three exact files pinned in SOURCES. This is
camera-normalized landmark-derived motion, NOT calibrated world mocap. No raw
videos, faces, names, or personal metadata are used. Source labels identify
ready, backswing, and hit only; overhead classification is ours, not a shot-type
annotation. All units are estimated after body normalization.
Usage: python derive-nthu-badminton.py input_dir output.json
Requires numpy, pandas, scipy.
"""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.ndimage import gaussian_filter1d
from scipy.optimize import minimize_scalar
REPO='https://github.com/Va6lue/Key-Frame-Detection-Badminton-Swing'
REF='2241ed2a8f6c9dfa3cf3a66864c4fd7fad96a125'
RAW=f'https://raw.githubusercontent.com/Va6lue/Key-Frame-Detection-Badminton-Swing/{REF}/Dataset/'
SOURCES={
 'all_coordinates_list.csv':'0c22eaa442e50b262067a0d58c5fd3556db10fb0087e4563ae6261bd26d5b410',
 'label_all_keyframe.csv':'34c332075ae6cce1de1868dfa58e5c562edf9d264366d1da393f0b68037e6f42',
 'videos_length.npy':'34d91db518c9eefa52cdbbaa658cc0a4e018399e498cd2f295252541c335177a'}
# Full-body landmark order verified against author's joint_detection.ipynb.
N,LS,RS,LE,RE,LW,RW,LP,RP,LI,RI,LT,RT,LH,RH,LK,RK,LA,RA,LHE,RHE,LTO,RTO=range(23)
BONES=[(LS,LE),(LE,LW),(RS,RE),(RE,RW),(LH,LK),(LK,LA),(RH,RK),(RK,RA),(LH,RH),(LS,RS),(LS,LH),(RS,RH)]
# Distinct source motion indices, selected by high right wrist on labeled hit,
# visible elbow extension, consistent segment lengths and plausible foot pose.
# No athlete expertise or exact shot type is attached to these indices.
CLIPS={'overheadControl':326,'overheadFast':278,'overheadLongPrep':162,'overheadHighReach':203,'overheadCompact':209}
FPS=30; HEIGHT=1.74

def sha(path):
 with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def lengths(p,edges):return np.stack([np.linalg.norm(p[:,u]-p[:,v],axis=-1) for u,v in edges],axis=1)
def transform(p):
 # Inputs use normalized camera x, upward normalized image y, MediaPipe z
 # with closer values smaller. Equalize x/y by portrait source aspect
 # (456 px width, 816 px height), invert depth to a right-handed frame.
 p=p.copy();p[:,:,1]*=816/456;p[:,:,2]*=-1
 d=np.stack([p[:,i]-p[:,j] for i,j in BONES],axis=1)
 def loss(z):
  e=d.copy();e[:,:,2]*=z;l=np.linalg.norm(e,axis=2);med=np.median(l,axis=0)
  return float(np.median(np.abs(l-med)/np.maximum(med,.0001),axis=0).mean())
 depth=minimize_scalar(loss,bounds=(.15,1.10),method='bounded').x;p[:,:,2]*=depth
 # Estimated body height via robust median limb lengths and nose-to-shoulder,
 # plus head cap; normalize to 1.74m fictional avatar rather than retain actual
 # anatomy. This is approximate depth calibration, not physical measurement.
 leg=np.mean(np.median(lengths(p,[(LH,LK),(LK,LA),(RH,RK),(RK,RA)]),axis=0))*2
 torso=np.mean(np.median(lengths(p,[(LH,LS),(RH,RS)]),axis=0))
 nose=np.median(np.linalg.norm((p[:,LS]+p[:,RS])/2-p[:,N],axis=-1));scale=HEIGHT/(leg+torso+nose+.12)
 p*=scale
 return gaussian_filter1d(p,sigma=.65,axis=0,mode='nearest'),float(depth),float(scale),loss(depth)

def frame_data(p,ready,back,hit):
 # Clip contains source ready through 500ms after the labeled strike (where
 # available). Keep original time interval instead of blending away key frames.
 start=max(0,ready-3);end=min(len(p)-1,hit+15)
 if not start<=ready<back<hit<end:raise ValueError('invalid label order')
 hip=(p[:,LH]+p[:,RH])*.5; shoulder=(p[:,LS]+p[:,RS])*.5
 right=p[:,RH]-p[:,LH];right[:,1]=0
 yaw=np.unwrap(np.arctan2(right[:,2],right[:,0]));yaw=gaussian_filter1d(yaw,1.0,mode='nearest')
 right=np.column_stack([np.cos(yaw),np.zeros(len(yaw)),np.sin(yaw)])
 forward=np.cross(np.broadcast_to([0.,1.,0.],right.shape),right)
 toes=(p[:,LTO]-p[:,LHE]+p[:,RTO]-p[:,RHE])*.5
 front=float(np.median(np.sum(toes[start:ready+1]*forward[start:ready+1],axis=1)))
 if front<=0:raise ValueError('ankle-to-toe forward check indicates bad orientation')
 def local(d):return np.column_stack([np.sum(d*right,axis=1),d[:,1],-np.sum(d*forward,axis=1)])
 # Ground height as robust lower envelope of toe/heel landmarks. Their lower
 # plane is not exact shoe sole, so planted-foot world IK must remain authoritative.
 ground=np.percentile(p[start:end+1,[LHE,RHE,LTO,RTO],1],6)
 hipY=hip[:,1]-ground;hipRef=np.median(hipY[start:back+1]);
 def adjusted(j):
  u=local(p[:,j]-hip);u[:,1]+=hipY;return u
 lf,rf=adjusted(LA),adjusted(RA);rw,lw=adjusted(RW),adjusted(LW)
 shvec=p[:,RS]-p[:,LS];twist=np.unwrap(np.arctan2(np.sum(shvec*forward,axis=1),np.sum(shvec*right,axis=1)))
 twist-=np.median(twist[start:ready+1]);chest=local(shoulder-hip);lean=np.arctan2(-chest[:,2],np.maximum(.10,chest[:,1]));lean-=np.median(lean[start:ready+1]);
 # In this source heading is independently normalized per frame. Peak wrist
 # speed relative pelvis is a timing proxy and separate from the labeled hit.
 speed=np.linalg.norm(np.gradient(rw,axis=0)*FPS,axis=1)
 # local canonical frame can turn; limit proxy to nearby forward swing region.
 pk=max(back,hit-8)+int(np.argmax(speed[max(back,hit-8):min(len(speed),hit+4)]))
 f=np.column_stack([lf,rf,rw,lw,hipY-hipRef,twist,lean])[start:end+1]
 if not np.all(np.isfinite(f)):raise ValueError('nonfinite normalized target')
 if np.max(np.abs(f[:,:12]))>2.5:raise ValueError('implausible target magnitude')
 duration=(end-start)/FPS
 labels={name:{'sourceFrame':int(i),'clipFrame':int(i-start),'tSeconds':round((i-start)/FPS,4),'normalized':round((i-start)/(end-start),4)} for name,i in [('ready',ready),('backswing',back),('hit',hit),('peakWristProxy',pk)]}
 shoulderw=p[hit,RS]-p[hit,RE];elboww=p[hit,RW]-p[hit,RE]
 angle=np.degrees(np.arccos(np.clip(shoulderw@elboww/np.linalg.norm(shoulderw)/np.linalg.norm(elboww),-1,1)))
 return {'duration':round(duration,4),'frameRate':FPS,'frameCount':len(f),'sourceFrameStart':int(start),'sourceFrameEndInclusive':int(end),'phaseLabels':labels,'peak':labels['hit']['normalized'],'wristPeakProxy':labels['peakWristProxy']['normalized'],'wristAboveNoseAtLabeledHitMetersApprox':round(float(p[hit,RW,1]-p[hit,N,1]),3),'elbowAngleAtLabeledHitDegreesApprox':round(float(angle),1),'toeForwardCheckMetersApprox':round(front,3),'frames':np.round(f,4).tolist()}

def build(inp,out):
 for name,digest in SOURCES.items():
  actual=sha(inp/name)
  if actual!=digest:raise ValueError(f'{name} sha mismatch: {actual}')
 coords=pd.read_csv(inp/'all_coordinates_list.csv')['coordinate'];a=np.stack(coords.apply(lambda x:np.fromstring(x.strip('[]'),sep=' '))).reshape(-1,23,3)
 y=pd.read_csv(inp/'label_all_keyframe.csv')['keyframe'].to_numpy();n=np.load(inp/'videos_length.npy',allow_pickle=False)
 if a.shape!=(40412,23,3) or len(y)!=len(a) or sum(n)!=len(a):raise ValueError('unexpected source shape')
 ix=np.concatenate([[0],np.cumsum(n)])
 clips={}
 for name,i in CLIPS.items():
  start,end=ix[i],ix[i+1];p,depth,scale,var=transform(a[start:end]);ph=[np.flatnonzero(y[start:end]==v) for v in [1,2,3]]
  if any(len(v)!=1 for v in ph):raise ValueError('ambiguous phase labels')
  ready,back,hit=[int(v[0]) for v in ph];clip=frame_data(p,ready,back,hit)
  if clip['wristAboveNoseAtLabeledHitMetersApprox']<.08:raise ValueError('not overhead')
  clip.update({'sourceMotionIndexZeroBased':i,'sourceGlobalRowStartZeroBased':int(start),'sourceGlobalRowEndExclusiveZeroBased':int(end),'source':RAW+'all_coordinates_list.csv','sha256':SOURCES['all_coordinates_list.csv'],'depthCalibration':round(depth,5),'heightCalibrationScale':round(scale,5),'medianRelativeBoneLengthDeviation':round(var,5),'classification':'right-handed overhead at source-labeled hit, inferred from skeleton; clear/smash/drop not annotated'})
  clips[name]=clip
 d={'license':'MIT','copyright':'Copyright (c) 2025 Jing-Yuan Chang','source':'Hsu, Jen-Hao; Lee, Chi-Chuan; Chang, Jing-Yuan; Lee, Duan-Shin (2025). Key Frame Detection in Badminton Swings and Its Application to Physical Education. IEEE Access 13, 91248-91262. DOI: 10.1109/ACCESS.2025.3572105. NTHU badminton team original recordings, 30fps, markerless MediaPipe estimates.','repository':REPO,'repositoryCommit':REF,'licenseURL':f'https://raw.githubusercontent.com/Va6lue/Key-Frame-Detection-Badminton-Swing/{REF}/LICENSE','inputs':{k:{'url':RAW+k,'sha256':v} for k,v in SOURCES.items()},'coordinateSchema':['lfX','lfY','lfZ','rfX','rfY','rfZ','rwX','rwY','rwZ','lwX','lwY','lwZ','hipDeltaY','torsoTwistRadians','torsoLeanRadians'],'limitations':'No metric mocap, exact contact or stroke identity. MediaPipe normalized perspective/depth approximations. x racket side positive, y up from estimated ground, z behind positive. Horizontal positions are pelvis-local and per-frame facing-relative; wrist and ankle y estimated ground-relative. Preserve authoritative foot locks and contact IK. Do not use this data to identify people or infer individual skill. MIT license must travel with derived clips.','clips':clips}
 out.write_text(json.dumps(d,separators=(',',':'))+'\n')
 for k,c in clips.items():print(k,c['sourceMotionIndexZeroBased'],c['frameCount'],c['duration'],c['phaseLabels']['hit'],c['wristAboveNoseAtLabeledHitMetersApprox'],c['elbowAngleAtLabeledHitDegreesApprox'])
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('input_dir',type=Path);a.add_argument('output',type=Path);z=a.parse_args();build(z.input_dir,z.output)

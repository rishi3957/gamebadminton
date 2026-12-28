#!/usr/bin/env python3
"""Retarget public CC-BY ACCAD locomotion and CC-BY-SA Tennis-MoCap
kinematic curves into pelvis-local sample data (meters). Usage: python
tools/derive-sports-motion.py <Male2_bvh.zip> <Tennis-MoCap raw folder> <output folder>.
No videos or personal metadata are used; each clip retains source attribution.
Peak wrist speed is a timing proxy, not recorded racket/shuttle contact.
"""
import numpy as np,re,zipfile,os
from scipy.spatial.transform import Rotation as R
def read_bvh(raw):
 s=raw.decode('utf-8-sig',errors='replace');head,motion=s.split('MOTION',1);stack=[];nodes=[];pending=None;skip=False
 for line in head.splitlines():
  t=line.strip().split()
  if not t:continue
  if t[0] in ('ROOT','JOINT'):
   pending={'name':t[1],'parent':stack[-1] if stack else -1,'offset':np.zeros(3),'ch':[]}; nodes.append(pending);pending=len(nodes)-1
  elif t[0]=='End':pending=-2
  elif t[0]=='{':stack.append(pending);pending=None
  elif t[0]=='}':stack.pop()
  elif t[0]=='OFFSET' and stack[-1]>=0:nodes[stack[-1]]['offset']=np.array(list(map(float,t[1:4])))
  elif t[0]=='CHANNELS' and stack[-1]>=0:nodes[stack[-1]]['ch']=t[2:]
 lines=motion.strip().splitlines();dt=float(lines[1].split(':')[1]);mat=np.loadtxt(lines[2:]);mat=np.atleast_2d(mat);n=len(mat);pos=np.zeros((n,len(nodes),3));rot=np.zeros((n,len(nodes),3,3));c=0
 for i,d in enumerate(nodes):
  off=np.broadcast_to(d['offset'],(n,3)).copy();rs=[];order=''
  for ch in d['ch']:
   ax='XYZ'.index(ch[0]);v=mat[:,c];c+=1
   if ch.endswith('position'):off[:,ax]+=v
   else:rs.append(v);order+=ch[0]
  m=R.from_euler(order,np.stack(rs,axis=1),degrees=True).as_matrix() if rs else np.broadcast_to(np.eye(3),(n,3,3))
  p=d['parent']
  if p<0:pos[:,i]=off;rot[:,i]=m
  else:pos[:,i]=pos[:,p]+np.einsum('nij,nj->ni',rot[:,p],off);rot[:,i]=np.matmul(rot[:,p],m)
 return {d['name']:pos[:,i]/100 for i,d in enumerate(nodes)},dt
def summarize(p,dt):
 hip=p['Hips'];lk='LeftUpLeg' if 'LeftUpLeg'in p else 'LeftHip';rk=lk.replace('Left','Right');lf='LeftFoot' if 'LeftFoot'in p else 'LeftAnkle';rf=lf.replace('Left','Right');right=p[rk]-p[lk];right[:,1]=0;right/=np.linalg.norm(right,axis=1)[:,None];forward=np.cross(np.tile([0,1,0],(len(hip),1)),right);start=len(hip)//10;basis=np.stack([right[start],np.array([0,1,0]),-forward[start]],axis=1);root=(hip-hip[0])@basis;ground=min(p[lf][:,1].min(),p[rf][:,1].min());speed=np.linalg.norm(np.diff(root[:,[0,2]],axis=0)/dt,axis=1);return root,ground,speed,basis

import hashlib,json
def sample_array(a,inds):
 return np.array([np.interp(inds,np.arange(len(a)),a[:,k]) for k in range(a.shape[1])]).T
def motion_frame_data(p,dt,a,b,steps=36,tennis=False):
 hip=p['Hips'];lh='LeftHip' if tennis else 'LeftUpLeg';rh='RightHip' if tennis else 'RightUpLeg';lf='LeftAnkle' if tennis else 'LeftFoot';rf='RightAnkle' if tennis else 'RightFoot';lw='LeftWrist' if tennis else 'LeftHand';rw='RightWrist' if tennis else 'RightHand';ls='LeftShoulder' if tennis else 'LeftArm';rs='RightShoulder' if tennis else 'RightArm'
 right=p[rh]-p[lh];right[:,1]=0;right/=np.maximum(1e-6,np.linalg.norm(right,axis=1)[:,None]);forward=np.cross(np.tile([0,1,0],(len(hip),1)),right)
 # The pelvis facing coordinate system follows the player, not global lab axes.
 def local(name):
  d=p[name]-hip;return np.stack([np.sum(d*right,axis=1),d[:,1],-np.sum(d*forward,axis=1)],axis=1)
 ground=min(p[lf][:,1].min(),p[rf][:,1].min());height=(np.median(p['Head'][:,1])-ground)+.13;scale=1.74/max(1.45,min(2.05,height))
 hip_y=(hip[:,1]-ground)*scale;hip_ref=np.median(hip_y[a:b])
 # Convert into pelvis-local x,y,z; y uses relative anatomical height.
 def adjusted(name):
  x=local(name)*scale;x[:,1]+=hip_y;return x
 feet=[]
 for name in [lf,rf]:
  temp=local(name)*scale;temp[:,1]=(p[name][:,1]-ground)*scale;feet.append(temp)
 shoulder=p[rs]-p[ls];shYaw=np.arctan2(np.sum(shoulder*forward,axis=1),np.sum(shoulder*right,axis=1));chest=local('Neck' if 'Neck'in p else 'Head');lean=np.arctan2(-chest[:,2],np.maximum(.10,chest[:,1]))
 # Bone-neutral shoulder/twist and lean curves, not the lab position.
 yaws=np.unwrap(shYaw);yaws-=np.median(yaws[a:min(b,a+6)]);leans=lean-np.median(lean[a:min(b,a+6)])
 inds=np.linspace(a,b-1,steps)
 data=np.column_stack([sample_array(feet[0],inds),sample_array(feet[1],inds),sample_array(adjusted(rw),inds),sample_array(adjusted(lw),inds),np.interp(inds,np.arange(len(hip)),hip_y-hip_ref),np.interp(inds,np.arange(len(hip)),yaws),np.interp(inds,np.arange(len(hip)),leans)])
 return np.round(data,4).tolist()
def build(accad_zip,tennis_dir,out):
 source=zipfile.ZipFile(accad_zip)
 locomotion={
 'sideLeft':'Male2_C24_QuickSidestepLeft.bvh','sideRight':'Male2_C25_QuickSidestepRight.bvh','backward':'Male2_C7_RunBackwards.bvh','forward':'Male2_C3_Run.bvh','ready':'Male2_E8_Bounce.bvh','advance':'Male2_E4_QuickAdvance.bvh','retreat':'Male2_E6_QuickRetreat.bvh'}
 result={}
 for name,file in locomotion.items():
  raw=source.read(file);p,dt=read_bvh(raw);root,g,speed,basis=summarize(p,dt)
  if name=='ready':a,b=20,min(len(root),145)
  elif name.startswith('side'):
   # One observed lateral step with incoming/loading and landing recovery.
   k=np.flatnonzero(speed>.25);a=max(0,k[0]-2);b=min(len(root),k[-1]+5)
  else:
   # Trim central motion rather than the stop/start endpoints.
   a=int(len(root)*.20);b=int(len(root)*.78)
  result[name]={'source':file,'sha256':hashlib.sha256(raw).hexdigest(),'duration':round((b-a)*dt,4),'frames':motion_frame_data(p,dt,a,b)}
 with open(out+'/accad-footwork.json','w') as f:json.dump({'license':'CC BY 3.0','source':'Open Motion Project by ACCAD/The Ohio State University','clips':result},f,separators=(',',':'))
 strokes={'forehand':'adorozco_Derecha.bvh','overhead':'adorozco_Remate_11seg.bvh','backhand':'adorozco_Reves_8seg.bvh','touchFore':'adorozco_VDerecha.bvh','touchBack':'adorozco_VReves.bvh'}
 result={}
 for name,file in strokes.items():
  raw=open(os.path.join(tennis_dir,file),'rb').read();p,dt=read_bvh(raw);w=p['RightWrist']-p['Hips'];v=np.linalg.norm(np.diff(w,axis=0)/dt,axis=1);idx=np.arange(len(v));idx=idx[(idx>75)&(idx<len(v)-75)];peak=int(idx[np.argmax(v[idx])]);
  # Peak wrist speed is a timing proxy, not a measured racket/ball hit.
  a=peak-45;b=peak+55;frames=motion_frame_data(p,dt,a,b,steps=49,tennis=True)
  result[name]={'source':file,'sha256':hashlib.sha256(raw).hexdigest(),'duration':round((b-a)*dt,4),'peak':round((peak-a)/(b-a-1),4),'frames':frames}
 with open(out+'/racket-kinetics.json','w') as f:json.dump({'license':'CC BY-SA 3.0','source':'Tennis-MoCap; Pulgarin-Giraldo et al. 2017; separately licensed modified kinematic clips, adapted only as racket biomechanics reference, not BGL assets','clips':result},f,separators=(',',':'))
if __name__=='__main__':
 import sys;build(*sys.argv[1:4])

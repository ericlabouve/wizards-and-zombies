// One directional edge per flick. Evaluate in the synchronized simulation,
// including when the second ray shares the first one's target index.
void switchLock(int who,int action,float pitch=0){
    auto& s=player(who);
    if(!action||!s.autoLocked||s.target<0||!targetAlive(s.target))return;
    if(action==3){
        if(!nativeShore||s.target!=MaxDead)return;
        for(int step=1;step<=4;++step){
            const int mark=(s.weakPoint+step)&3;
            if(mark==3&&court.staggerLeft<=0)continue;
            if(!(court.brokenMask&(1<<mark))){s.weakPoint=mark;return;}
        }
        return;
    }
    const V p=party[who].p;
    const V forward=(focusPoint(who,s.target)-p).unit();
    const V right={-forward.z,forward.x};
    const bool oldMoon=(court.trackMask&(1<<who))!=0;
    float best=1000;
    int next=-1;
    bool moon=false;
    for(int i=0;i<=MaxDead+int(twinsApart());++i){
        const bool wing=i>MaxDead;
        const int id=wing?MaxDead:i;
        if((id==s.target&&(id!=MaxDead||oldMoon==wing))||!targetAlive(id))continue;
        const V at=wing?court.twin:targetPoint(id);
        const V rel=at-p;
        const float range=rel.length();
        if(range<.10f||range>36.f||!inFocusCone(who,at,pitch,id==MaxDead))continue;
        const float side=right.dot(rel)*(action==1?-1.f:1.f);
        const float front=forward.dot(rel)/range;
        if(side<.001f||front<-.20f)continue;
        const float score=(1-front)*40+range*.08f;
        if(score>=best||!(id==MaxDead?clear(p,at):visibleEnemy(p,dead[id])))continue;
        best=score;next=id;moon=wing;
    }
    if(next<0)return;
    s.target=next;s.weakPoint=0;
    if(moon)court.trackMask|=1<<who;
    else court.trackMask&=~(1<<who);
}

// The input bearing is sampled before lock steering. Leave a little extra
// room for a moving lock, but never chase a target past the camera.
bool inFocusCone(int who,V at,float pitch,bool boss,bool retained=false)const{
    const auto& a=party[who];
    const V delta=at-a.p;
    const float range=delta.length();
    if(range<.01f)return retained;
    if(a.dir.dot(delta)<range*(retained?.809017f:.882948f))return false; // 36 / 28 degrees
    // Test against the height of the body, rather than the feet of a tall guardian.
    const float floor=terrainRise(at)-terrainRise(a.p)-player(who).jumpHeight-2.f+(boss?dragon.height:0.f);
    const float nearEdge=pitch>0?floor+(boss?6.f:2.7f):floor;
    const float margin=retained?.81f:.58f;
    return pitch>0?range*(pitch-margin)<=nearEdge*(1+pitch*margin)
                  :range*(pitch+margin)>=nearEdge*(1-pitch*margin);
}

// One bit per horde slot, then four sockets per guardian. Moon keeps her
// own bits when promoted into Sun's slot. No per-target network payload.
static constexpr int VolleyEnd=MaxDead+8;
static_assert(VolleyEnd<=64,"Focus marks must fit a single mask");
static constexpr int socketStart(bool moon){return MaxDead+(moon?4:0);}
V volleyPoint(int bit)const{
    if(bit<MaxDead)return dead[bit].p;
    return bit>=socketStart(true)&&twinsApart()?court.twin:dragon.p;
}
unsigned long long focusMarks(int who)const{
    const auto& s=player(who);
    if(!s.autoLocked||s.target<0||s.target>MaxDead)return 0;
    if(s.target<MaxDead||!nativeShore)return 1ULL<<s.target;
    const bool moon=court.moonOnly||(twinsApart()&&trackingMoon(who));
    const unsigned parts=1u|(6u&~court.brokenMask)|(court.staggerLeft>0?8u:0u);
    return (unsigned long long)parts<<socketStart(moon);
}
unsigned long long validMarks(int who,unsigned long long marks)const{
    if(!marks)return 0;
    const V from=party[who].p;
    for(int id=0;id<MaxDead;++id){
        const auto bit=1ULL<<id;
        if((marks&bit)&&(!targetAlive(id)||(dead[id].p-from).length()>36.f||!visibleEnemy(from,dead[id])))
            marks&=~bit;
    }
    for(int m=0;m<2;++m){
        const int first=socketStart(m);
        if(!(marks&(15ULL<<first)))continue;
        const V at=volleyPoint(first);
        if(!dragonTarget()||(!twinsApart()&&bool(m)!=court.moonOnly)||
           (at-from).length()>36.f||!clear(from,at))marks&=~(15ULL<<first);
        else marks&=~((unsigned long long)((court.brokenMask&6)|(court.staggerLeft>0?0:8))<<first);
    }
    return marks;
}
static int markCount(unsigned long long marks){
    int n=0;
    for(;marks;marks&=marks-1)++n;
    return n;
}
void fireVolley(int who,unsigned long long marks,float power){
    const int count=markCount(marks);
    const float share=power/count;
    auto& caster=party[who];
    // Resolve all endpoints before damage can destroy a socket or promote Moon.
    for(int i=0;i<VolleyEnd;++i)if(marks&(1ULL<<i))
        emit(SplitBeam,who,caster.p,volleyPoint(i),float(count),i);
    for(int i=0;i<MaxDead;++i)if(marks&(1ULL<<i))
        damage(dead[i],share,true,who,dead[i].p-caster.p,.68f,0);
    for(int m=1;m>=0;--m){
        const int parts=int((marks>>socketStart(m))&15);
        if(parts)damageDragon(share*markCount(parts),true,who,0,m!=0,parts);
    }
    if(spell(0,who).kind==drain)caster.hp=low(caster.maxHp,caster.hp+spell(0,who).power*.16f);
}

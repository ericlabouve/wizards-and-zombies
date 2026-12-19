// One directional edge per flick. Evaluate in the synchronized simulation,
// including when the second ray shares the first one's target index.
void switchLock(int who,int action){
    auto& s=player(who);
    if(!action||!s.autoLocked||s.target<0||!targetAlive(s.target))return;
    if(action==3){
        if(s.target!=MaxDead)return;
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
        if(range<.10f||range>36.f)continue;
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

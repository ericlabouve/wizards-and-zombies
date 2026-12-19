// A distance clock prevents the legs racing while the rider pushes against
// masonry. Repeat samples (photo mode and pause) leave contact state intact.
struct FCentaurStride {
    struct FLeg {float Reach=0,Lift=0,Phase=0;bool Landed=false;};
    Night::V Last{};
    int Rider=-2;
    float Clock=-1,Speed=0,Stride=0,Previous=0,Distance=0;
    bool Update(Night::V at,float seconds,int rider,bool reset){
        const float dt=seconds-Clock;
        const float distance=(at-Last).length();
        const bool jump=reset||rider!=Rider||dt<0||dt>.25f||distance>2.8f;
        if(jump){
            Rider=rider;Last=at;Clock=seconds;
            Previous=Stride=Speed=Distance=0;
            return true;
        }
        Previous=Stride;
        Distance=0;
        if(dt<=0)return false;
        Last=at;Clock=seconds;
        Distance=rider<0?0:distance;
        const float pace=Night::low(Distance/dt,12.f);
        Speed+=(pace-Speed)*Night::clamp(dt*13.f,0.f,1.f);
        const float cycle=3.27f+.88f*Gallop();
        Stride+=Distance/cycle;
        if(Stride>=1){Stride-=1;Previous-=1;}
        return false;
    }
    float Gait()const{return Night::clamp(Speed/5.4f,0,1);}
    float Gallop()const{
        const float t=Night::clamp((Speed-5.4f)/3.6f,0,1);
        return t*t*(3-2*t);
    }
    FLeg Sample(int index)const{
        // The trailing hind hoof launches first. Forefeet arrive in quick
        // succession, followed by a short all-feet-clear flight phase.
        const float lead=index==0?.53f:index==1?.37f:index==2?0.f:.86f;
        const float phase=Stride+lead;
        const float t=phase-int(phase);
        const float gait=Gait(),gallop=Gallop();
        const float stance=.34f-.105f*gallop;
        const float swing=Night::clamp((t-stance)/(1-stance),0,1);
        const float smooth=swing*swing*(3-2*swing);
        const float sweep=(3.27f+.88f*gallop)*stance*.5f;
        const float travel= t<stance?1-2*t/stance:2*smooth-1;
        const float lift=4*swing*(1-swing)*(.24f+.17f*gallop);
        return {travel*sweep*gait,lift*gait,t,Previous+lead<int(phase)};
    }
};

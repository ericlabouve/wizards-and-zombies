// Contact events live in the presentation, independent of the combat tick.
// Time can jump (replay/remote follow), and an airborne stride never splashes.
struct FReliquaryRipples{
    using Point=Night::V;
    struct Track {Point p{};float last=-1,distance=0;bool air=false,right=false;};
    struct Wake {Point p{};float start=-3,amount=0;int patch=0;};
    struct Hollow {Point p,axis,lamp;};
    struct Reach {Point p,across;};
    static constexpr Hollow hollows[]={
        {{-3.9f,3.4f},{2.5f,1.65f},{-5.9f,1.15f}},{{3.6f,6.3f},{1.8f,3.1f},{5.9f,1.15f}},
        {{-18.3f,18.9f},{3,1.9f},{-22.4f,22.5f}},{{-14.4f,-18.1f},{3.1f,1.75f},{-22.4f,-22.5f}},
        {{1.4f,-15.2f},{2.7f,1.9f},{5.9f,-22.5f}},{{19.5f,-9.8f},{1.8f,2.5f},{22.4f,-22.5f}},
        {{19.1f,18.6f},{2.4f,2.7f},{22.4f,22.5f}},{{12,10.6f},{2.5f,1.6f},{9.1f,22.5f}}
    };
    static constexpr Reach brook[]={
        #include "BrookBind.inl"
    };
    static float weight(Point p,int patch){
        if(patch<0){
            if(p.x<2.6f||p.z>-4.8f)return 0;
            float nearest=2;
            for(const auto& span:brook){
                const auto d=p-span.p;
                if(d.dot(d)>1.1f)continue;
                nearest=Night::low(nearest,d.dot(d)/span.across.dot(span.across));
            }
            return Night::clamp(3*(.98f-nearest),0,1);
        }
        const auto& water=hollows[patch];
        const auto off=p-water.p;
        const auto x=off.x/water.axis.x,z=off.z/water.axis.z;
        return Night::clamp(3*(.89f-x*x-z*z),0,1);
    }
    Track contacts[4+Night::MaxDead]{};
    Wake wakes[20]{};
    int cursor=0;
    void tick(int id,float time,Point p,bool air,bool stream){
        auto& last=contacts[id];
        const auto prior=last;
        const auto d=p-prior.p;
        const float travel=d.length();
        last.p=p;last.last=time;last.air=air;
        if(prior.last<0||time<prior.last||time>prior.last+.32f||travel>2.2f||air){
            last.distance=0;
            return;
        }
        const float stride=id<4?.97f:.71f;
        last.distance+=travel;
        if(last.distance<stride&&!prior.air)return;
        last.distance=prior.air?0:last.distance-stride;
        last.right=!prior.right;
        const auto step=p+Point{-d.z,d.x}.unit()*(last.right?.124f:-.124f);
        for(int patch=stream?-1:0;patch<(stream?0:8);patch++){
            const float gain=weight(step,patch);
            if(gain<=0)continue;
            wakes[cursor]={step,time,gain*(prior.air?1.54f:id<4?1:.59f),patch};
            cursor=(cursor+1)%20;
            return;
        }
    }
} Ripples;

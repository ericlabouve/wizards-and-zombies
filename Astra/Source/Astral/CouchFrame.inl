// Pure geometry in simulation metres. At zero yaw, world +X is forward
// (simulation -z); world +Y is screen right (simulation +x).
struct FCouchFrame {
    struct Subject { Night::V Point; float Feet,Top,Hover; };
    static constexpr float Pitch=64.f;
    static constexpr float Down=.8987940463f,Forward=.4383711468f;
    static constexpr float SafeX=.774f,SafeY=.654f;
    Night::V At{};
    float Floor=0,Range=0;

    static float FieldOfView(float aspect){
        return Night::clamp(78.f+(aspect-16.f/9)*14.f,65.f,104.f);
    }

    // All playable floors lie between -2 and +7 metres. Cast through a
    // slightly taller slab to handle views from below the high summit.
    template<class Sample>
    static bool Ground(Night::V origin,double height,Night::V ray,double dz,
                       Night::V& hit,Sample terrain){
        if(dz>=-.01||height<.2)return false;
        double first=height>8?(height-8.)/(-dz):0.;
        double last=(height+3.)/(-dz);
        for(int i=0;i<18;i++){
            const double t=(first+last)*.5;
            if(height+t*dz>terrain(origin+ray*float(t)))first=t;
            else last=t;
        }
        hit=origin+ray*float((first+last)*.5);
        return true;
    }

    float Fit(const Subject& actor,float tanX,float tanY) const {
        const float ahead=At.z-actor.Point.z;
        const float side=Night::absVal(actor.Point.x-At.x);
        // Horizontal and forward extents of the wizard, including the
        // wand and cape. Account for perspective depth at the near edge.
        const float radius=1.12f;
        const float near=Forward*(ahead-radius)-Down*(actor.Top-Floor);
        const float leftRight=(side+radius)/(tanX*SafeX)-near;
        // Fit the top and bottom of the entire padded box. The vertical
        // term is affine in height until the divide, so endpoints suffice.
        float limit=leftRight;
        for(int i=0;i<2;i++){
            const float h=(i?actor.Top:actor.Feet)-Floor;
            const float rise=Down*ahead+Forward*h;
            const float depth=Forward*ahead-Down*h;
            const float above=rise/(tanY*SafeY)-depth+radius*Night::absVal(Down/(tanY*SafeY)-Forward);
            const float below=(-rise+radius*Down)/(tanY*SafeY)-depth+radius*Forward;
            limit=Night::high(limit,Night::high(above,below));
        }
        return limit;
    }
    void Follow(const Subject* players,int count,float tanX,float tanY,
                float slide,float zoom,bool reset){
        Night::V goal{};
        float ground=0;
        for(int i=0;i<count;i++){
            goal=goal+players[i].Point;
            ground+=players[i].Feet+1.15f+players[i].Hover*.5f;
        }
        goal=goal*(1.f/count);
        ground/=count;
        if(reset||Range<=0.f){
            At=goal;Floor=ground;
        }else{
            At=At+(goal-At)*slide;
            Floor+=(ground-Floor)*slide;
        }
        // Fixed height until either player approaches the HUD margins.
        // Reserve enough space for a short sprint before easing back in.
        const float base=Night::high(18.6f,7.45f/tanY);
        float need=0;
        for(int i=0;i<count;i++)need=Night::high(need,Fit(players[i],tanX,tanY));
        const float goalRange=Night::high(base,need*1.08f);
        if(reset||Range<=0)Range=goalRange;
        else Range=Night::high(need,Range+(goalRange-Range)*(goalRange>Range?slide:zoom));
    }
};

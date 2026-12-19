// Pure rig and timing curves for The Last Draw. Kept out of the party state:
// dropping a rendered frame can never lengthen an input window or change a hit.
struct FSmokeMotion{
    using Scene=FLastDraw;
    using Point=Night::V;
    static float ease(float a,float b,float t){
        const float q=Scene::unit((t-a)/(b-a));
        return q*q*(3-2*q);
    }
    // Frame the first two trials like a portrait. Aster stands at the centre
    // in co-op, the players flanking him. Leave lanes alone during play.
    static bool lineUp(const Scene& s){
        return s.stage==Scene::Ready||s.stage==Scene::Hold||s.stage==Scene::Puffs||
               s.stage==Scene::Reward||s.stage==Scene::Miss;
    }
    static Point mark(const Scene& s,int seat){
        if(seat<0)return {s.seats>1?0.f:.77f,0};
        const float x=s.seats==1?-.77f:(seat%2?1.f:-1.f)*(1+seat/2)*1.26f;
        return {x,.12f+.072f*x*x};
    }
    // Aster notices the book, walks under the rowan, then takes the pipe.
    struct Discovery{Point pos,dir;float step,bend,reach,lift;};
    static Discovery discovery(float t){
        const float walk=ease(.12f,3.49f,t);
        const float stop=ease(2.41f,3.55f,t);
        const float kneel=ease(3.07f,4.02f,t)*(1-ease(4.08f,5.33f,t));
        const Point at={-3.62f+3.62f*walk,-5.18f+1.78f*walk};
        return {at,Point{.876f*(1-stop),.486f+.514f*stop}.unit(),
            ease(.11f,.79f,t)*(1-stop),kneel,ease(3.18f,3.97f,t),ease(4.02f,5.32f,t)};
    }
    struct Vanish{Point pos,dir;float step,body,gate;};
    static Vanish escape(float t){
        const float f=ease(.15f,4.06f,t);
        const float curve=std::sin(f*3.14159265f);
        return {{.75f*curve,1.04f-6.35f*f},Point{.35f*std::cos(f*3.14159265f),-1}.unit(),
            ease(.24f,1,t),1-ease(3.33f,3.98f,t),ease(.42f,1.67f,t)*(1-ease(3.99f,4.79f,t))};
    }
    struct Puff{float lift,heat,blow;};
    static Puff pipe(const Scene& s,int seat,int echo=0){
        const bool rival=seat<0;
        const auto& wizard=s.wizardAt(rival?0:seat);
        const auto& other=s.shades[echo];
        const float t=float(s.age);
        const float pulse=rival?other.puff:wizard.puff;
        switch(s.stage){
            case Scene::Hold:{
                const bool stop=rival?t>=s.delay:wizard.released;
                const float end=t-(rival?s.delay:wizard.draw);
                const float lift=stop?1-.7f*ease(.01f,.38f,end):.36f+.64f*ease(0,.22f,t);
                return {lift,stop?0.f:1.f,stop?1-ease(.0f,.58f,end):0.f};
            }
            case Scene::Puffs:{
                const float blow=ease(0,.048f,1-pulse)*ease(0,.52f,pulse);
                return {1-.24f*blow,.38f+.62f*pulse,pulse};
            }
            case Scene::Inhale:return {.31f+.69f*ease(0,.48f,t),1,0};
            case Scene::Tunnel:return rival?Puff{.13f,0,0}:Puff{.25f,0,pulse};
            case Scene::College:return {.23f,0,0};
            case Scene::Spark:{
                const float heat=ease(.04f,1.7f,t)*(1-ease(3.35f,5.1f,t));
                return {.23f+.77f*ease(0,1.43f,t),heat,t<3.48f?0.f:1-ease(3.48f,4.29f,t)};
            }
            case Scene::Duel:{
                const float q=rival?(other.wind>0?1-other.wind/(s.phase==1?.92f:.72f):0):wizard.charge;
                return {.32f+.68f*ease(0,.16f,q),Scene::unit(.19f+.81f*q),pulse};
            }
            default:return {.34f,.14f,0};
        }
    }
    static float fistDrive(float remaining){
        const float t=.2f-remaining;
        return ease(.007f,.067f,t)*(1-ease(.078f,.195f,t));
    }
    static float recoil(float remaining){
        const float t=.2f-remaining;
        return ease(.055f,.086f,t)*(1-ease(.09f,.2f,t));
    }
    // All spawn points are on the actual knuckles. The empty glove turns
    // once, tumbles onto its palm and bounces twice on the ice.
    static float tossAge(const Scene& s,int seat,int side){
        if(s.stage!=Scene::Gloves)return 3.f;
        return float(s.age)-(seat<0?.82f:4.06f)-.31f*side-.09f*(seat+1);
    }
    // Draw the forearm in, then whip it away as each cuff lets go.
    struct Throw{float gather,flick;};
    static Throw sweep(float t){
        const float cock=ease(-.51f,-.24f,t)*(1-ease(-.17f,.015f,t));
        const float whip=ease(-.17f,.046f,t)*(1-ease(.05f,.41f,t));
        return {cock,whip};
    }
    struct Toss{float travel,height,spin;};
    static Toss toss(float t){
        const float flight=Scene::unit(t/.88f);
        const float rest=Scene::unit((t-.88f)/.43f);
        const float bounce=.185f*(1-rest)*std::fabs(std::sin(rest*6.2831853f));
        return {flight+.16f*(2-rest)*rest,
            (1-flight)*(1.32f+3.77f*flight)+.064f+bounce,450*flight-153*bounce};
    }
    // Track a moving parcel of smoke. At offset zero this exactly reproduces
    // the judged centre and width. All lanes taper down to the same mouth.
    static constexpr float Flow=3.36f;
    struct Section{Point centre;float height,radius,opacity;};
    static Section tube(const Scene& s,int seat,float offset){
        const bool inhale=s.stage==Scene::Inhale;
        const float t=inhale?0:float(s.age);
        const float open=1-ease(5.18f,6.78f,offset);
        const float x=s.lane(seat)+s.scale()*s.tunnel(t+offset/Flow);
        const float strength=inhale?ease(.38f,1.35f,float(s.age)):1;
        return {{x*open,3.6f-offset},1.66f-.38f*open,
            .057f+(s.scale()*Scene::Radius-.057f)*open,
            (.46f+.54f*open)*strength};
    }
};

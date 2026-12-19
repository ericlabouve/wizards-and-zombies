// Deterministic, engine-free adaptation of Web/embersTrial.js. Keep the story
// and trial clocks separate from Night's wave clock and never advance while paused.
struct FLastDraw {
    using Point=Night::V;
    enum Stage {
        Plea,Terms,College,Spark,Comets,Bloom,Eclipse,Betrayal,Gloves,Smoke,
        Ready,Hold,Puffs,Inhale,Tunnel,Miss,Reward,DuelReady,Duel,Split,Fallen,
        BoxingReady,Boxing,BoxingMiss,Knockout,Escape,Trail,End
    };
    enum Signal {None,Gather,Puff,Release,Chime,Won,Failed,Shot,Thunder,Impact,Gate,Jab,Bell};
    struct Command {
        Point move{},aim{};
        bool hold=false,press=false,guard=false,infuse=false,left=false,right=false,skip=false;
    };
    struct Shade {
        Point p{},aim{};
        float life=0,max=0,hit=0,wind=0,wait=0,moving=0,puff=0;
        int casts=0;
    } shades[3]{};
    struct Minion{
        Point p{},slam{},dir{};
        float hp=0,age=0,wind=0,swing=0,hit=0;
        bool walking=false;
    } minions[4]{};
    struct Bolt{
        Point p{},velocity{};
        float life=0,power=0,charge=0;
        int kind=-1;bool hostile=false;
    } bolts[64]{};
    Stage stage=Plea;
    Signal signal=None;
    Point player{0,3.6f},aim{0,-1};
    inline static constexpr Point traces[]={{-4,.9f},{3.9f,-1},{-.5f,-4}};
    static constexpr int Goal=300;
    static constexpr float Radius=1.12f,Window=.85f;
    unsigned int seed=0;
    int round=0,tokens=0,bonus=0,banked=0,phase=1,taps=0,rivalTaps=0,miss=0;
    int punches=0,theirs=0,hand=0,spell=0,mask=0;
    float health=100,maximum=100,mana=100,capacity=100,attack=1;
    float delay=0,draw=0,inside=0,sign=1,puff=0,flash=0,walking=0;
    float guard=0,ward=0,hit=0,cool=0,charge=0,burst=0,slam=0,reply=0;
    double age=0;
    float randomUnit(){seed=1664525u*seed+1013904223u;return float(seed>>8)/16777216.f;}
    static float unit(float x){return Night::clamp(x,0,1);}
    static void tick(float& x,float dt){x=Night::high(x-dt,0);}
    float duration()const{
        constexpr float cue[]={5.2f,6.3f,5.9f,5.2f,4.5f,4.5f,5.1f,5.6f,6.8f,6.4f};
        return stage<=Smoke?cue[stage]:0;
    }
    int voice()const{return stage<=Smoke?1+int(stage):stage==Ready?11+round:stage==Split?14:0;}
    int opponents()const{return phase==2?3:1;}
    bool fighting()const{return stage==Duel||stage==DuelReady||stage==Fallen||stage==Split;}
    bool boxing()const{return (stage>=BoxingReady&&stage<=Knockout)||stage==Gloves;}
    bool memory()const{return stage>=College&&stage<=Eclipse;}
    float tunnel(float t)const{
        t=Night::clamp(t,0,18);
        return sign*2.25f*std::sin(t*(.78f+.055f*t));
    }
    bool aligned()const{return Night::absVal(tunnel(float(age))-player.x)<=Radius;}
    void set(Stage next){
        stage=next;age=0;
        for(auto& e:minions)e={};
        for(auto& f:bolts)f={};
        puff=walking=hit=flash=guard=ward=cool=charge=burst=0;
        if(stage==Ready){
            delay=inside=0;taps=rivalTaps=bonus=miss=0;
            player={0,3.6f};aim={0,-1};
        }
        if(stage==Hold){delay=1.75f+1.55f*randomUnit();signal=Gather;}
        if(stage==Puffs){taps=1;puff=1;signal=Puff;}
        if(stage==Inhale)signal=Gather;
        if(stage==Tunnel){sign=randomUnit()<.5f?-1:1;puff=1;signal=Puff;}
        if(stage==Miss)signal=Failed;
        if(stage==Reward){tokens+=bonus;banked=tokens;signal=Won;}
        if(stage==Split){phase=2;signal=Thunder;banked=tokens;}
        if(fighting()&&stage!=Fallen){
            health=maximum;mana=capacity;tokens=banked;spell=0;
            player={0,3.6f};aim={0,-1};
            for(int i=0;i<3;i++){
                Shade& e=shades[i];e={};e.p={i==0?0.f:i==1?-4.f:4.f,-3.4f};
                e.max=e.life=i==0?4100.f:phase==2?1435.f:0.f;
                e.wait=phase==2?.85f+.46f*i:1.25f;
            }
        }
        if(next==Gloves||next==BoxingReady||next==Boxing){
            punches=theirs=0;slam=reply=0;health=maximum;player={0,.95f};aim={0,-1};
            if(next==Boxing)signal=Bell;
        }
        if(next==Knockout)signal=Thunder;
        if(next==BoxingMiss)signal=Failed;
        if(next==Trail||next==Escape){player={0,3.6f};aim={0,-1};}
    }
    void start(bool beyond,unsigned int randomSeed,float hp,float mp,float power){
        *this=FLastDraw{};seed=randomSeed;
        health=maximum=hp;mana=capacity=mp;attack=power;
        set(beyond?Escape:Plea);
    }
    void skip(){
        set(stage==Gloves?BoxingReady:stage==Smoke?Escape:stage==Betrayal?DuelReady:
            stage==Split?Duel:stage==Escape?Trail:Ready);
    }
    void contest(const Command& cmd,float dt){
        const float time=float(age);
        if(stage==Ready){
            if(round==0&&cmd.hold)set(Hold);
            if(round>0&&cmd.press)set(round==1?Puffs:Inhale);
        }else if(stage==Hold){
            if(time>=delay&&time-dt<delay)signal=Release;
            if(time>delay+Window){miss=2;set(Miss);}
            else if(!cmd.hold){
                if(time<=delay){miss=1;set(Miss);}
                else{draw=time;bonus=time-delay<.24f?3:time-delay<.46f?2:1;set(Reward);}
            }
        }else if(stage==Puffs){
            const int n=int(Night::low(time,10)*6);
            if(n!=rivalTaps){rivalTaps=n;shades[0].puff=1;}
            if(time>=10){bonus=taps>60?3:0;miss=3;set(bonus?Reward:Miss);}
            else if(cmd.press){++taps;puff=1;signal=Puff;}
        }else if(stage==Inhale){
            if(time>=1.35f)set(Tunnel);
        }else if(stage==Tunnel){
            const float elapsed=Night::clamp(18-time+dt,0,dt);
            player.x=Night::clamp(player.x+Night::clamp(cmd.move.x,-1,1)*elapsed*7.2f,-3.1f,3.1f);
            walking=unit(Night::absVal(cmd.move.x));
            if(aligned()){
                const int last=int(inside);inside+=elapsed;
                if(int(inside)>last){flash=1;signal=Chime;}
            }
            if(time>=18){bonus=inside>=15.9995f?3:0;miss=4;set(bonus?Reward:Miss);}
        }else if(stage==Reward&&time>=2.65f){
            if(round==2)set(Betrayal);else{++round;set(Ready);}
        }else if(stage==Miss&&time>=1.65f&&!cmd.hold)set(Ready);
    }
    void move(Point input,float dt){
        const float distance=input.length();
        player=player+input*(dt*5*(1-.55f*charge)/Night::high(1,distance));
        player.x=Night::clamp(player.x,-6.7f,6.7f);player.z=Night::clamp(player.z,-5,5);
        walking=unit(distance);
    }
    void fire(Point p,Point dir,float speed,float damage,float q,int kind=-1,bool hostile=false){
        for(auto& f:bolts)if(f.life<=0){
            f={p,dir.unit()*speed,2.3f,float(int(.5f+damage)),q,kind,hostile};break;
        }
    }
    void exhale(bool infuse){
        const float drift=(randomUnit()*2-1)*(.36f+draw*.124f)*.064f;
        const float power=(32+280*charge*charge)*attack;
        const int kind=infuse&&tokens?spell:-1;
        auto shoot=[&](float offset,float dmg,float side=0){
            const float c=std::cos(offset+drift),s=std::sin(offset+drift);
            const Point right={-aim.z,aim.x};
            fire(player+right*side,aim*c+right*s,kind==2?19:26,power*dmg,charge,kind);
        };
        if(kind>=0){
            --tokens;burst=1.38f;spell=(kind+1)%3;
            if(kind==0)for(int i=-1;i<=1;i++)shoot(-i*.072f,.58f,i*.8f);
            else if(kind==1)for(int i=-4;i<=4;i++)shoot(i*.115f,.76f);
            else shoot(0,1.85f);
        }else shoot(0,1);
        mana-=3;cool=.39f;puff=1;charge=0;signal=Shot;
    }
    void wizard(const Command& cmd,float dt){
        mana=Night::low(capacity,mana+5*dt);
        tick(guard,dt);tick(ward,dt);tick(cool,dt);tick(hit,dt);tick(burst,dt);
        if(cmd.guard&&!cmd.hold&&!charge&&tokens&&!ward){guard=1.65f;ward=3.2f;--tokens;signal=Gather;}
        if(!cool&&mana>=3&&(cmd.hold||cmd.press))charge=unit(charge+dt*.5f);
        move(cmd.move,dt);
        if(cmd.aim.length()>.08f)aim=cmd.aim.unit();
        if(!cmd.hold&&charge>0)exhale(cmd.infuse);
    }
    void summon(Shade& e,int i){
        const int slot=i?i+1:!minions[1].hp?1:0;
        auto& b=minions[slot];
        if(b.hp>0)return;
        b={};b.hp=i?68.f:165.f;
        b.p=i?Point{Night::clamp(e.p.x+(i==1?1:-1),-6.4f,6.4f),Night::clamp(e.p.z+.6f,-4.6f,4.6f)}:
            Point{slot?-4.7f:4.7f,-1.65f};
        b.dir=(player-b.p).unit();
        signal=Gate;
    }
    void hostile(Shade& e,int i,float dt){
        if(!e.life)return;
        const bool split=phase==2;
        const float t=float(age),theta=t*.69f+i*2.0943951f;
        const Point dest={split?5.9f*std::sin(theta)+.6f*std::sin(t*1.35f):4.9f*std::sin(t*.63f),
                          split?.1f-4.35f*std::cos(theta):-.8f-3.6f*std::cos(t*.47f)};
        const Point step=dest-e.p;
        const float dist=Night::low((split?4.85f:3.25f)*(e.wind?.22f:1.f)*dt,step.length());
        e.p=e.p+step.unit()*dist;
        const Point away=e.p-player;
        if(away.length()<2.2f){
            e.p=e.p+away.unit()*(2.2f-away.length());
            e.p.x=Night::clamp(e.p.x,-6.65f,6.65f);e.p.z=Night::clamp(e.p.z,-5,5);
        }
        e.moving=unit(dist/Night::high(.001f,dt*3));
        tick(e.hit,dt);e.wait-=dt;
        if(e.wait<=0&&!e.wind){e.aim=player;e.wind=split?.72f:.92f;signal=Gather;}
        else if(e.wind){
            tick(e.wind,dt);
            if(!e.wind){
                const bool volley=!split&&e.life<e.max*.5f;
                fire(e.p,e.aim-e.p,9,split?14:22,1,-1,true);
                if(volley)for(int j=-1;j<=1;j+=2)fire(e.p,e.aim-e.p+Point{j*1.75f,0},8,14,.65f,-1,true);
                if(++e.casts%(i?2:3)==0)summon(e,i);
                e.puff=1;e.wait=split?1.58f:volley?1.12f:1.47f;signal=Thunder;
            }
        }
    }
    void wound(float power){
        if(guard||hit)return;
        health=Night::high(0,health-float(int(.5f+power*(1+charge))));
        hit=.38f;signal=Failed;
    }
    void minion(Minion& b,bool common,float dt){
        if(!b.hp)return;
        tick(b.hit,dt);b.age+=dt;
        if(b.age>=(common?7:11)){b.hp=0;return;}
        if(b.age<.9f)return;
        b.walking=false;
        if(b.wind){
            tick(b.wind,dt);
            if(!b.wind){
                b.swing=.68f;
                if((player-b.slam).length()<=(common?.92f:1.2f))wound(common?8:14);
            }
        }else if(b.swing)tick(b.swing,dt);
        else{
            b.dir=(player-b.p).unit();
            if((player-b.p).length()<=(common?1.1f:1.46f)){b.slam=player;b.wind=.82f;}
            else{b.walking=true;b.p=b.p+b.dir*((common?2.25f:1.55f)*dt);}
        }
    }
    void collide(Bolt& f,float dt){
        const Point delta=f.velocity*dt;
        auto nearSegment=[&](Point target,float radius){
            const Point rel=target-f.p;
            return (rel-delta*unit(rel.dot(delta)/Night::high(.000001f,delta.dot(delta)))).length()<radius;
        };
        if(f.hostile){
            if(nearSegment(player,guard?.98f:.54f)){wound(f.power);f.life=0;}
        }else{
            for(auto& b:minions)if(b.hp&&b.age>=.42f&&nearSegment(b.p,f.kind==2?1.68f:.86f+.32f*f.charge)){
                b.hp=Night::high(0,b.hp-f.power);b.hit=.16f;signal=Impact;f.life=0;return;
            }
            for(auto& e:shades)if(e.life&&nearSegment(e.p,f.kind==2?1.52f:.66f+.56f*f.charge)){
                e.life=Night::high(0,e.life-f.power);e.hit=.16f;signal=Impact;f.life=0;return;
            }
        }
        f.p=f.p+delta;f.life-=dt;
        if(Night::absVal(f.p.x)>10||Night::absVal(f.p.z)>9)f.life=0;
    }
    void duel(const Command& cmd,float dt){
        for(int i=0;i<opponents();i++)hostile(shades[i],i,dt);
        for(int i=0;i<4;i++)minion(minions[i],i>1,dt);
        if(health>0)wizard(cmd,dt);
        for(auto& f:bolts)if(f.life>0)collide(f,dt);
        if(!shades[0].life&&!shades[1].life&&!shades[2].life)set(phase==1?Split:Gloves);
        else if(health<=0){tokens=banked;set(Fallen);}
    }
    void fists(const Command& cmd,float dt){
        tick(slam,dt);tick(reply,dt);tick(hit,dt);tick(shades[0].hit,dt);
        if(stage==Knockout){if(age>=1.45)set(Smoke);return;}
        if(stage==BoxingMiss&&age<1)return;
        if(stage==Boxing){
            const int landed=int((age+.000001)/.42);
            if(landed>theirs){theirs=landed;reply=.2f;hit=.16f;signal=Impact;}
            if(theirs>=Goal){set(BoxingMiss);return;}
        }
        if(cmd.left||cmd.right){
            if(stage!=Boxing)set(Boxing);
            punches+=int(cmd.left)+int(cmd.right);slam=.2f;hand=cmd.right?1:-1;shades[0].hit=.16f;signal=Jab;
            if(punches>=Goal){punches=Goal;set(Knockout);}
        }
    }
    void step(float dt,const Command& cmd){
        signal=None;age+=dt;tick(puff,dt*4);tick(flash,dt*2.6f);
        for(auto& e:shades)tick(e.puff,dt*4);
        if(stage<=Smoke){
            if(cmd.skip)skip();
            else if(age>=duration()){if(stage>=Eclipse)skip();else set(Stage(int(stage)+1));}
        }else if(stage==Duel)duel(cmd,dt);
        else if(boxing())fists(cmd,dt);
        else if(stage==Split){if(age>=3.4||cmd.skip)skip();}
        else if(stage==DuelReady||stage==Fallen){
            if((stage==DuelReady||age>1.4)&&cmd.press){set(Duel);wizard(cmd,dt);}
        }else if(stage==Escape){if(age>=4.8||cmd.skip)set(Trail);}
        else if(stage==Trail){
            move(cmd.move,dt);
            if(walking>.01f)aim=cmd.move.unit();
            for(int i=0;i<3;i++)if(!(mask&(1<<i))&&(player-traces[i]).length()<1.15f){mask|=1<<i;signal=Gate;}
            if(mask==7)set(End);
        }else if(stage!=End)contest(cmd,dt);
    }
};

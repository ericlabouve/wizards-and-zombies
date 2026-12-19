// Deterministic, engine-free adaptation of Web/embersTrial.js. Keep the story
// and trial clocks separate from Night's wave clock and never advance while paused.
struct FDrawWizard {
    Night::V player{0,3.6f},aim{0,-1};
    int tokens=0,bonus=0,banked=0,taps=0,hand=0,spell=0,landed=0;
    float health=100,maximum=100,mana=100,capacity=100,attack=1;
    float draw=0,inside=0,puff=0,flash=0,walking=0;
    float guard=0,ward=0,hit=0,cool=0,charge=0,burst=0,slam=0;
    // Separate animation clocks keep rapid alternating hands in flight
    // even when the next jab lands before the previous glove returns.
    float fistsLeft[2]{};
    int strikes[2]{};
    bool ready=false,released=false;
};
struct FLastDraw: FDrawWizard {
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
        Point p{},aim{},targets[4]{};int count=0;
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
    int seats=1,defender=0;
    FDrawWizard partners[3]{};
    FDrawWizard& wizardAt(int i){return i?partners[i-1]:*this;}
    const FDrawWizard& wizardAt(int i)const{return i?partners[i-1]:*this;}
    float scale()const{return Night::low(1,3.f/seats);}
    float lane(int i)const{return (i-(seats-1)*.5f)*7.3f*scale();}
    bool finished(bool beyond)const{return stage==End||(!beyond&&stage==Escape);}
    int rivalTarget(int hitIndex)const{
        // Walk along the arc of wizards, then back. No 170-degree snaps.
        if(seats==1)return 0;
        const int span=2*(seats-1);
        const int pos=(hitIndex+seats/2)%span;
        return pos<seats?pos:span-pos;
    }
    int lastPunch()const{
        int leader=0;
        for(int i=1;i<seats;i++)if(wizardAt(i).slam>wizardAt(leader).slam)leader=i;
        return leader;
    }
    int nearest(Point p)const{
        int mark=0;float dist=1.e6f;
        for(int i=0;i<seats;i++){
            const auto& w=wizardAt(i);
            const float range=(w.player-p).length();
            if(w.health>0&&range<dist){dist=range;mark=i;}
        }
        return mark;
    }
    inline static constexpr Point traces[]={{-4,.9f},{3.9f,-1},{-.5f,-4}};
    static constexpr int Goal=300;
    static constexpr float Radius=1.12f,Window=.85f;
    unsigned int seed=0;
    int round=0,phase=1,rivalTaps=0,miss=0;
    int punches=0,theirs=0,mask=0;
    float delay=0,sign=1,reply=0;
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
    bool aligned(int i=0)const{
        return Night::absVal(lane(i)+tunnel(float(age))*scale()-wizardAt(i).player.x)<=Radius*scale();
    }
    void set(Stage next){
        // Decide before drawing the tunnel preview. A late coin flip here
        // would mirror every turn on the first scoring frame.
        if(next==Inhale||(next==Tunnel&&stage!=Inhale))sign=randomUnit()<.5f?-1:1;
        stage=next;age=0;
        for(auto& e:minions)e={};
        for(auto& f:bolts)f={};
        if(stage==Ready){delay=0;rivalTaps=miss=0;}
        if(stage==Hold){delay=1.75f+1.55f*randomUnit();signal=Gather;}
        if(stage==Puffs)signal=Puff;
        if(stage==Inhale)signal=Gather;
        if(stage==Tunnel)signal=Puff;
        if(stage==Miss)signal=Failed;
        if(stage==Reward)signal=Won;
        if(stage==Split){phase=2;signal=Thunder;}
        if(fighting()&&stage!=Fallen){
            const float life=4100+2300*(seats-1);
            for(int i=0;i<3;i++){
                Shade& e=shades[i];e={};e.p={i==0?0.f:i==1?-4.f:4.f,-3.4f};
                e.max=e.life=i==0?life:phase==2?float(int(.5f+life*.35f)):0.f;
                e.wait=phase==2?.85f+.46f*i:1.25f;
            }
        }
        const bool gloves=next==Gloves||next==BoxingReady||next==Boxing;
        if(gloves){punches=theirs=0;defender=rivalTarget(0);reply=0;if(next==Boxing)signal=Bell;}
        if(next==Knockout)signal=Thunder;
        if(next==BoxingMiss)signal=Failed;
        for(int i=0;i<seats;i++){
            auto& w=wizardAt(i);
            w.puff=w.walking=w.hit=w.flash=w.guard=w.ward=w.cool=w.charge=w.burst=0;
            if(stage==Ready){
                w.ready=w.released=false;w.taps=w.bonus=0;w.inside=0;
                w.player={lane(i),3.6f};w.aim={0,-1};
            }
            if(stage==Puffs){w.puff=1;w.taps=1;}
            if(stage==Tunnel)w.puff=1;
            if(stage==Reward){w.tokens+=w.bonus;w.banked=w.tokens;}
            if(stage==Split)w.banked=w.tokens;
            if(fighting()&&stage!=Fallen){
                w.health=w.maximum;w.mana=w.capacity;w.tokens=w.banked;w.spell=0;
            }
            if((fighting()&&stage!=Fallen)||next==Trail||next==Escape||next==Plea){
                w.player={(i-(seats-1)*.5f)*2.3f,3.6f};w.aim={0,-1};
            }
            if(gloves){
                const float a=(i-(seats-1)*.5f)*(seats==2?1.24f:.98f);
                w.fistsLeft[0]=w.fistsLeft[1]=0;w.strikes[0]=w.strikes[1]=0;
                w.slam=0;w.landed=0;w.health=w.maximum;w.player={.91f*std::sin(a),.91f*std::cos(a)};w.aim=w.player.unit()*-1;
            }
        }
    }
    void start(bool beyond,unsigned int randomSeed,float hp,float mp,float power,int count=1){
        *this=FLastDraw{};seed=randomSeed;
        seats=count>=1&&count<=4?count:1;
        for(int i=0;i<seats;i++){
            auto& w=wizardAt(i);
            w.health=w.maximum=hp;w.mana=w.capacity=mp;w.attack=power;
        }
        set(beyond?Escape:Plea);
    }
    void startParty(bool beyond,unsigned int randomSeed,const Night::Simulation& game){
        start(beyond,randomSeed,game.party[0].maxHp,game.maxMana,
              Night::primaryAttackAtLevel(game.characterLevel),game.localPlayers);
        for(int i=1;i<seats;i++){
            auto& w=wizardAt(i);
            const auto& ps=game.player(i);
            w.health=w.maximum=game.party[i].maxHp;
            w.mana=w.capacity=ps.maxMana;
            w.attack=Night::primaryAttackAtLevel(ps.characterLevel);
        }
    }
    void skip(){
        set(stage==Gloves?BoxingReady:stage==Smoke?Escape:stage==Betrayal?DuelReady:
            stage==Split?Duel:stage==Escape?Trail:Ready);
    }
    void award(bool tunnelRound){
        auto score=[&](int i){return tunnelRound?int(wizardAt(i).inside*1000+.5f):wizardAt(i).taps;};
        int best=0;
        for(int i=0;i<seats;i++)if(score(i)>best)best=score(i);
        if(best<(tunnelRound?16000:61)){miss=tunnelRound?4:3;set(Miss);return;}
        for(int i=0;i<seats;i++)wizardAt(i).bonus=score(i)==best?3:0;
        set(Reward);
    }
    void contest(const Command* cmd,float dt){
        const float time=float(age);
        bool all=true;
        if(stage==Ready){
            for(int i=0;i<seats;i++){
                auto& w=wizardAt(i);
                w.ready=round==0?cmd[i].hold:w.ready||cmd[i].press;
                all&=w.ready;
            }
            if(all)set(round==0?Hold:round==1?Puffs:Inhale);
        }else if(stage==Hold){
            if(time>=delay&&time-dt<delay)signal=Release;
            for(int i=0;i<seats;i++){
                auto& w=wizardAt(i);
                if(w.released)continue;
                if(time>delay+Window){miss=2;set(Miss);return;}
                if(cmd[i].hold){all=false;continue;}
                if(time<delay){miss=1;set(Miss);return;}
                w.draw=time;w.bonus=time-delay<.24f?3:time-delay<.46f?2:1;w.released=true;
            }
            if(all)set(Reward);
        }else if(stage==Puffs){
            const int n=int(Night::low(time,10)*6);
            if(n!=rivalTaps){rivalTaps=n;shades[0].puff=1;}
            if(time>=10){award(false);return;}
            for(int i=0;i<seats;i++)if(cmd[i].press){auto& w=wizardAt(i);++w.taps;w.puff=1;signal=Puff;}
        }else if(stage==Inhale){
            if(time>=1.35f)set(Tunnel);
        }else if(stage==Tunnel){
            const float elapsed=Night::clamp(18-time+dt,0,dt);
            for(int i=0;i<seats;i++){
                auto& w=wizardAt(i);
                w.player.x=Night::clamp(w.player.x+Night::clamp(cmd[i].move.x,-1,1)*elapsed*7.2f*scale(),lane(i)-3.1f*scale(),lane(i)+3.1f*scale());
                w.walking=unit(Night::absVal(cmd[i].move.x));
                if(aligned(i)){
                    const int last=int(w.inside);w.inside+=elapsed;
                    if(int(w.inside)>last){w.flash=1;signal=Chime;}
                }
            }
            if(time>=18)award(true);
        }else if(stage==Reward&&time>=2.65f){
            if(round==2)set(Betrayal);else{++round;set(Ready);}
        }else if(stage==Miss&&time>=1.65f){
            for(int i=0;i<seats;i++)if(cmd[i].hold)return;
            set(Ready);
        }
    }
    void move(FDrawWizard& w,Point input,float dt){
        const float distance=input.length();
        w.player=w.player+input*(dt*5*(1-.55f*w.charge)/Night::high(1,distance));
        w.player.x=Night::clamp(w.player.x,-6.7f,6.7f);w.player.z=Night::clamp(w.player.z,-5,5);
        w.walking=unit(distance);
    }
    void fire(Point p,Point dir,float speed,float damage,float q,int kind=-1,bool hostile=false){
        for(auto& f:bolts)if(f.life<=0){
            f={p,dir.unit()*speed,2.3f,float(int(.5f+damage)),q,kind,hostile};break;
        }
    }
    void exhale(FDrawWizard& w,bool infuse){
        const float drift=(randomUnit()*2-1)*(.36f+w.draw*.124f)*.064f;
        const float power=(32+280*w.charge*w.charge)*w.attack;
        const int kind=infuse&&w.tokens?w.spell:-1;
        auto shoot=[&](float offset,float dmg,float side=0){
            const float c=std::cos(offset+drift),s=std::sin(offset+drift);
            const Point right={-w.aim.z,w.aim.x};
            fire(w.player+right*side,w.aim*c+right*s,kind==2?19:26,power*dmg,w.charge,kind);
        };
        if(kind>=0){
            --w.tokens;w.burst=1.38f;w.spell=(kind+1)%3;
            if(kind==0)for(int i=-1;i<=1;i++)shoot(-i*.072f,.58f,i*.8f);
            else if(kind==1)for(int i=-4;i<=4;i++)shoot(i*.115f,.76f);
            else shoot(0,1.85f);
        }else shoot(0,1);
        w.mana-=3;w.cool=.39f;w.puff=1;w.charge=0;signal=Shot;
    }
    void wizard(FDrawWizard& w,const Command& cmd,float dt){
        w.mana=Night::low(w.capacity,w.mana+5*dt);
        tick(w.guard,dt);tick(w.ward,dt);tick(w.cool,dt);tick(w.hit,dt);tick(w.burst,dt);
        if(cmd.guard&&!cmd.hold&&!w.charge&&w.tokens&&!w.ward){w.guard=1.65f;w.ward=3.2f;--w.tokens;signal=Gather;}
        if(!w.cool&&w.mana>=3&&(cmd.hold||cmd.press))w.charge=unit(w.charge+dt*.5f);
        move(w,cmd.move,dt);
        if(cmd.aim.length()>.08f)w.aim=cmd.aim.unit();
        if(!cmd.hold&&w.charge>0)exhale(w,cmd.infuse);
    }
    void summon(Shade& e,int i){
        const int slot=i?i+1:!minions[1].hp?1:0;
        auto& b=minions[slot];
        if(b.hp>0)return;
        b={};b.hp=i?68.f:165.f;
        b.p=i?Point{Night::clamp(e.p.x+(i==1?1:-1),-6.4f,6.4f),Night::clamp(e.p.z+.6f,-4.6f,4.6f)}:
            Point{slot?-4.7f:4.7f,-1.65f};
        b.dir=(wizardAt(nearest(b.p)).player-b.p).unit();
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
        const Point away=e.p-wizardAt(nearest(e.p)).player;
        if(away.length()<2.2f){
            e.p=e.p+away.unit()*(2.2f-away.length());
            e.p.x=Night::clamp(e.p.x,-6.65f,6.65f);e.p.z=Night::clamp(e.p.z,-5,5);
        }
        e.moving=unit(dist/Night::high(.001f,dt*3));
        tick(e.hit,dt);e.wait-=dt;
        if(e.wait<=0&&!e.wind){
            int count=0;
            for(int j=0;j<seats;j++)if(wizardAt(j).health>0)e.targets[count++]=wizardAt(j).player;
            if(!count)return;
            e.aim=e.targets[e.casts%count];
            if(split)e.targets[0]=e.aim;
            e.count=split?1:count;
            e.wind=split?.72f:.92f;signal=Gather;
        }
        else if(e.wind){
            tick(e.wind,dt);
            if(!e.wind){
                const bool volley=!split&&e.life<e.max*.5f;
                for(int j=0;j<e.count;j++){
                    const Point delta=e.targets[j]-e.p;
                    fire(e.p,delta,9,split?14:22,1,-1,true);
                    if(volley)for(int k=-1;k<=1;k+=2)fire(e.p,delta+Point{k*1.75f,0},8,14,.65f,-1,true);
                }
                if(++e.casts%(i?2:3)==0)summon(e,i);
                e.puff=1;e.wait=split?1.58f:volley?1.12f:1.47f;signal=Thunder;
            }
        }
    }
    void wound(float power,int i=0){
        auto& w=wizardAt(i);
        if(!w.health||w.guard||w.hit)return;
        w.health=Night::high(0,w.health-float(int(.5f+power*(1+w.charge))));
        w.hit=.38f;signal=Failed;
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
                for(int j=0;j<seats;j++)if((wizardAt(j).player-b.slam).length()<=(common?.92f:1.2f))wound(common?8:14,j);
            }
        }else if(b.swing)tick(b.swing,dt);
        else{
            const Point target=wizardAt(nearest(b.p)).player;
            b.dir=(target-b.p).unit();
            if((target-b.p).length()<=(common?1.1f:1.46f)){b.slam=target;b.wind=.82f;}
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
            for(int i=0;i<seats;i++){
                const auto& w=wizardAt(i);
                if(w.health>0&&nearSegment(w.player,w.guard?.98f:.54f)){wound(f.power,i);f.life=0;break;}
            }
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
    void duel(const Command* cmd,float dt){
        for(int i=0;i<opponents();i++)hostile(shades[i],i,dt);
        for(int i=0;i<4;i++)minion(minions[i],i>1,dt);
        for(int i=0;i<seats;i++)if(wizardAt(i).health>0)wizard(wizardAt(i),cmd[i],dt);
        for(auto& f:bolts)if(f.life>0)collide(f,dt);
        if(!shades[0].life&&!shades[1].life&&!shades[2].life)set(phase==1?Split:Gloves);
        else{
            for(int i=0;i<seats;i++)if(wizardAt(i).health>0)return;
            for(int i=0;i<seats;i++)wizardAt(i).tokens=wizardAt(i).banked;
            set(Fallen);
        }
    }
    void fists(const Command* cmd,float dt){
        tick(reply,dt);tick(shades[0].hit,dt);
        for(int i=0;i<seats;i++){
            auto& w=wizardAt(i);
            tick(w.slam,dt);tick(w.hit,dt);tick(w.fistsLeft[0],dt);tick(w.fistsLeft[1],dt);
        }
        if(stage==Knockout){if(age>=1.45)set(Smoke);return;}
        if(stage==BoxingMiss&&age<1)return;
        if(stage==Boxing){
            const int n=int((age+.000001)/.42);
            if(n>theirs){theirs=n;reply=.2f;defender=rivalTarget(n);wizardAt(defender).hit=.16f;signal=Impact;}
            if(theirs>=Goal){set(BoxingMiss);return;}
        }
        for(int i=0;i<seats;i++)if(cmd[i].left||cmd[i].right){
            if(stage!=Boxing)set(Boxing);
            auto& w=wizardAt(i);
            const int n=punches==Goal-1?1:int(cmd[i].left)+int(cmd[i].right);
            if(cmd[i].right){w.fistsLeft[0]=.2f;w.strikes[0]=w.landed+1;}
            if(cmd[i].left&&(!cmd[i].right||n>1)){w.fistsLeft[1]=.2f;w.strikes[1]=w.landed+n;}
            punches+=n;w.landed+=n;w.slam=.2f;w.hand=cmd[i].right?1:-1;shades[0].hit=.16f;signal=Jab;
            if(punches>=Goal){set(Knockout);return;}
        }
    }
    // Hold, infuse, and chapter marker persist in the relay. L/R, guard and
    // skip are edges. Keep Use (bit 1) clear to avoid world prompt handling.
    static Night::Simulation::PlayerInput encode(const Command& c){
        const int bits=256|(c.hold?16:0)|(c.press||c.right?1:0)|(c.left?32:0)|
            (c.infuse?4:0)|(c.guard?64:0)|(c.skip?16384:0);
        return {c.move,c.aim,0,-1,bits};
    }
    static Command decode(const Night::Simulation::PlayerInput& raw){
        Command c;
        if(!(raw.flags&256))return c;
        c.move=raw.move;c.aim=raw.facing;
        c.hold=raw.flags&16;c.press=c.right=raw.flags&1;c.left=raw.flags&32;
        c.guard=raw.flags&64;c.infuse=raw.flags&4;c.skip=raw.flags&16384;
        return c;
    }
    // All visuals read this state after the ordered frame has been consumed.
    // No simulation result depends on camera, sound, local seat or wall time.
    template<typename Notify>
    void advance(float dt,Command* cmd,Notify notify){
        for(float remaining=dt;remaining>0;){
            const float sub=Night::low(remaining,1.f/60);
            stepTeam(sub,cmd);
            remaining-=sub;
            if(signal!=None)notify(signal);
            for(int i=0;i<seats;i++)
                cmd[i].skip=cmd[i].press=cmd[i].left=cmd[i].right=cmd[i].guard=false;
        }
    }
    unsigned digest()const{
        unsigned h=2166136261u;
        auto add=[&](unsigned value){h=(h^value)*16777619u;};
        auto sample=[&](float value){add(unsigned(int(value*1024)));};
        auto point=[&](Point p){sample(p.x);sample(p.z);};
        add(stage);add(round);add(phase);add(seed);add(seats);add(mask);add(defender);
        add(punches);add(theirs);add(miss);add(rivalTaps);
        sample(float(age));sample(reply);sample(delay);sample(sign);
        for(int i=0;i<seats;i++){
            const auto& w=wizardAt(i);
            point(w.player);point(w.aim);sample(w.health);sample(w.mana);sample(w.attack);
            sample(w.maximum);sample(w.capacity);sample(w.guard);sample(w.ward);
            sample(w.hit);sample(w.cool);sample(w.charge);sample(w.inside);sample(w.draw);
            add(w.landed);add(w.hand);add(w.ready);add(w.released);add(w.spell);
            add(w.banked);add(w.tokens);add(w.bonus);add(w.taps);
        }
        for(const auto& e:shades){
            point(e.p);point(e.aim);sample(e.life);sample(e.max);
            sample(e.wind);sample(e.wait);add(e.casts);add(e.count);
            for(int i=0;i<e.count;i++)point(e.targets[i]);
        }
        for(const auto& b:minions){
            sample(b.hp);if(!b.hp)continue;
            point(b.p);point(b.slam);point(b.dir);sample(b.age);sample(b.wind);sample(b.swing);
        }
        for(const auto& f:bolts){
            add(f.life>0);if(f.life<=0)continue;
            point(f.p);point(f.velocity);sample(f.life);sample(f.power);sample(f.charge);add(f.kind);add(f.hostile);
        }
        return h;
    }
    void step(float dt,const Command& one){
        Command commands[4]={one};stepTeam(dt,commands);
    }
    void stepTeam(float dt,const Command* cmd){
        signal=None;age+=dt;
        bool skipping=false,pressed=false;
        for(int i=0;i<seats;i++){
            tick(wizardAt(i).puff,dt*4);tick(wizardAt(i).flash,dt*2.6f);
            skipping|=cmd[i].skip;pressed|=cmd[i].press;
        }
        for(auto& e:shades)tick(e.puff,dt*4);
        if(stage<=Smoke){
            if(skipping)skip();
            else if(age>=duration()){if(stage>=Eclipse)skip();else set(Stage(int(stage)+1));}
        }else if(stage==Duel)duel(cmd,dt);
        else if(boxing())fists(cmd,dt);
        else if(stage==Split){if(age>=3.4||skipping)skip();}
        else if(stage==DuelReady||stage==Fallen){
            if((stage==DuelReady||age>1.4)&&pressed){
                set(Duel);for(int i=0;i<seats;i++)wizard(wizardAt(i),cmd[i],dt);
            }
        }else if(stage==Escape){if(age>=4.8||skipping)set(Trail);}
        else if(stage==Trail){
            for(int j=0;j<seats;j++){
                auto& w=wizardAt(j);
                move(w,cmd[j].move,dt);
                if(w.walking>.01f)w.aim=cmd[j].move.unit();
                for(int i=0;i<3;i++)if(!(mask&(1<<i))&&(w.player-traces[i]).length()<1.15f){mask|=1<<i;signal=Gate;}
            }
            if(mask==7)set(End);
        }else if(stage!=End)contest(cmd,dt);
    }
};

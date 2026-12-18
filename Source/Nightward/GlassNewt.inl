// The black floor remembers a predator. Below the glass there is no
// target. While above it, the head borrows one normal horde targeting
// slot so every spell, the party AI and the damage ledger see the same foe.
    enum NewtPhase { Gone, Sounding, Ripple, Breach, Beached, Snap, Plunge, Shatter };
    struct GlassHunter {
        int phase, slot, waveDue, victim, serial;
        float elapsed, life, capacity;
        V from, point, facing, impact;
        float recoil;
        bool grounded;
    } newt;
    static constexpr float NewtRadius=3.15f, NewtReach=5.5f, NewtCos=.68f;
    bool glassBody(const Actor& e)const{return newt.slot && &dead[newt.slot-1]==&e;}
    bool belowGlass()const{
        return newt.phase==Sounding||newt.phase==Ripple||newt.phase==Plunge;
    }
    float newtSeconds()const{
        constexpr float seconds[]={1,3.65f,1.5f,.9f,4,1,.65f,1.25f};
        return seconds[newt.phase];
    }
    void glassPhase(int next){
        newt.elapsed=0;newt.phase=next;
        if(next==Sounding){
            newt.victim=newt.serial%localPlayers;
            newt.grounded=false;
            ++newt.serial;
        }
    }
    void wakeNewt(){
        if(map!=4||training||firstLight()!=1||newt.phase||wave<newt.waveDue)return;
        const int serial=newt.serial;
        newt={};newt.serial=serial;
        newt.waveDue=wave+3;
        newt.capacity=newt.life=(2700+110.f*low(wave,60))*(1+.32f*(localPlayers-1))*(1+.5f*echoPower());
        newt.from={0,-21};
        newt.point=party[0].p;
        newt.facing={0,1};
        glassPhase(Sounding);
    }
    bool snapThreat(V p)const{
        const V delta=p-newt.point;
        const float dist=delta.length();
        return dist<=NewtReach&&delta.dot(newt.facing)>=NewtCos*dist&&clear(newt.point,p,.02f);
    }
    void scatterNewt(){
        newt.life=0;newt.slot=0;
        glassPhase(Shatter);
        // The same ivory token as the Regent. No additional floor clutter.
        for(int i=0;i<localPlayers;i++)++ivoryKeys[i];
    }
    // Leave room to aim even for a player who jumps in place or rings
    // the dial. Face the mask toward the mark and keep its retreat
    // corridor clear. Prefer the side in front of the targeted wizard.
    void landNewt(){
        auto& n=newt;
        const V front=party[n.victim].dir,side={-front.z,front.x};
        constexpr V fans[]={{1,0},{.8660254f,.5f},{.8660254f,-.5f},{.5f,.8660254f},
            {.5f,-.8660254f},{0,1},{0,-1},{-.70710678f,.70710678f},{-.70710678f,-.70710678f},{-1,0}};
        n.impact=n.point;n.recoil=0;
        for(float r=2.6f;r>1;r-=.7f){
            for(const V f:fans){
                const V aim=front*f.x+side*f.z;
                V p=n.point+aim*r;
                if(!inBounds(p)||!clear(n.point,p,.36f))continue;
                bool blocked=false;
                for(int i=0;i<partySize();i++)
                    if(party[i].hp>0&&(p-party[i].p).length()<1.12f)blocked=true;
                if(blocked)continue;
                n.facing=aim*(-1);n.recoil=r;
                return;
            }
        }
    }
    void breachGlass(){
        // Wait below the floor when a summoned ally is using the last row.
        // Add a walker first to clear any old Diver or Regent for that slot.
        auto* e=addDead(newt.point,0);
        if(!e)return;
        newt.slot=int(e-dead)+1;
        landNewt();
        e->type=2;e->speed=0;e->pactRest=30;e->dir=newt.facing;
        e->hp=newt.life;e->maxHp=newt.capacity;
        glassPhase(Breach);
        const int pad=resonatorAt(newt.point);
        if(pad>=0)orrery.flash[pad]=1;
        // A dial reverses the breach. In either case the eruption can be
        // steered into a pack. Damage never crosses a bank.
        for(auto& z:dead)if(z.hp>0&&!z.entrySlot&&!z.pact&& &z!=e){
            if((z.p-newt.point).length()>NewtRadius||!clear(newt.point,z.p,.02f))continue;
            z.stun=high(z.stun,1.5f);
            damage(z,z.maxHp*(z.type==2?.55f:1.f),false);
        }
        if(newt.grounded)return;
        for(int i=0;i<partySize();i++){
            const auto& a=party[i];
            if(a.hp<=0||(a.p-newt.point).length()>NewtRadius||!clear(newt.point,a.p,.02f))continue;
            if(i<localPlayers&&player(i).jumpHeight>.2f)continue;
            wound(i,newt.point,76);
            if(!newt.slot)return; // A reflection can finish it.
        }
    }
    void submergeNewt(){
        auto& a=dead[newt.slot-1];
        newt.life=a.hp;newt.point=a.p;
        for(int i=0;i<localPlayers;i++){
            auto& s=player(i);
            if(s.target==newt.slot-1){s.target=-1;s.autoLocked=false;}
        }
        a={};--living;newt.slot=0;
        glassPhase(Plunge);
    }
    void tickNewt(float dt){
        auto& n=newt;
        if(!n.phase||over)return;
        const float before=n.elapsed;
        n.elapsed+=dt;
        if(n.slot){
            auto& e=dead[n.slot-1];
            e.hurt=decay(e.hurt,dt);e.hex=decay(e.hex,dt);e.stun=decay(e.stun,dt);
            // Knockbacks can push the head while it is beached. Lock the
            // warning to the jaw when committed to a bite.
            if(n.phase==Breach){
                // Clear the marked wizard’s sight before the mask crests.
                const float left=1-clamp(n.elapsed/.51f,0,1);
                n.point=e.p=n.impact-n.facing*(n.recoil*(1-left*left*left));
            }else if(n.phase==Beached)n.point=e.p;
            else e.p=n.point;
            n.life=e.hp;
            if(n.phase==Beached&&!n.grounded){
                const V aim=party[closestHuman(n.point)].p-n.point;
                if(aim.length()>.08f){
                    V toward=aim.unit();
                    if(toward.dot(n.facing)<-.985f)toward={-n.facing.z,n.facing.x};
                    n.facing=(n.facing+(toward-n.facing)*low(1,dt*4)).unit();
                }
            }
            e.dir=n.facing;
            if(n.phase==Snap&&before<.75f&&n.elapsed>=.75f&&e.stun<=0){
                for(int i=0;i<partySize();i++){
                    if(party[i].hp>0&&snapThreat(party[i].p))wound(i,n.point,105);
                    if(!n.slot)return;
                }
            }
        }
        if(n.phase==Sounding){
            if(party[n.victim].hp<=0||soaring(n.victim)){
                for(int j=1;j<=localPlayers;j++){
                    const int k=(n.victim+j)%localPlayers;
                    if(party[k].hp>0&&!soaring(k)){n.victim=k;break;}
                }
            }
            n.point=soaring(n.victim)?manta[n.victim].landing:party[n.victim].p;
            if(n.elapsed>=newtSeconds()){
                const V axis=(n.point-n.from).unit();
                n.facing=axis.length()>.9f?axis:V{0,1};
                n.grounded=resonatorAt(n.point)>=0;
                glassPhase(Ripple);
            }
            return;
        }
        if(n.elapsed<newtSeconds())return;
        switch(n.phase){
            case Ripple:breachGlass();break;
            case Breach:glassPhase(Beached);break;
            case Beached:
                if(n.grounded)submergeNewt();
                else glassPhase(Snap);
                break;
            case Snap:submergeNewt();break;
            case Plunge:n.from=n.point;glassPhase(Sounding);break;
            case Shatter:
                glassPhase(Gone);
                // Only the first kill breaks the hull. The next hunt is
                // on the Strand itself, still three waves from the last.
                if(crossing.depth==2)openDepth(3);
                break;
            default:break;
        }
    }
    void snapshotNewt(float* d)const{
        const auto& n=newt;
        d[0]=n.phase;d[1]=low(1,n.elapsed/newtSeconds());
        d[2]=n.point.x;d[3]=n.point.z;d[4]=n.facing.x;d[5]=n.facing.z;
        d[6]=n.from.x;d[7]=n.from.z;d[8]=n.grounded;d[9]=n.slot;
        d[10]=n.slot?dead[n.slot-1].hp:n.life;d[11]=n.capacity;
        d[12]=n.serial;d[13]=n.victim;d[14]=n.waveDue;
        d[15]=NewtRadius;d[16]=NewtReach;d[17]=NewtCos;
        d[18]=n.impact.x;d[19]=n.impact.z;
    }

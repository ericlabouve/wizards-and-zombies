// Perception is reconsidered independently by each creature. Navigation still
// shares the four wizard route caches when a wall cuts off a direct approach.
    static constexpr V bearings[]={{1,0},{.866f,.5f},{.5f,.866f},{0,1},{-.5f,.866f},{-.866f,.5f},
                                   {-1,0},{-.866f,-.5f},{-.5f,-.866f},{0,-1},{.5f,-.866f},{.866f,-.5f}};
    void awaken(Actor& e){
        auto& m=e.mind;
        m.victim=-1;
        m.favourite=int(roll(4));
        m.flank=bearings[roll(12)];
        m.flankWidth=1.5f+.035f*roll(100);
        m.gait=.78f+.0022f*roll(101);
        m.notice=.8f+.032f*roll(100);
        // Runners and bone hounds catch movement sooner. Heavy sentinels stop
        // and listen longer before abandoning their post.
        if(e.type==1||e.type==3)m.notice*=.52f;
        if(e.type==4)m.notice*=1.25f;
        m.check=.04f+.004f*roll(90);
        m.idle=roll(5)==0;
        e.dir=bearings[roll(12)];
        m.drift=e.dir;
    }
    bool hordeCanHunt(const Actor& a)const{
        return a.hp>0&&!inMeadowCamp(a.p)&&!(fearLair()&&fearedRoom(a.p));
    }
    bool finishingWave()const{return nativeShore&&pending==0&&living<=4;}
    float noticeRadius()const{return onStrand()?5.f:6.f;}
    bool nearbyTarget(const Actor& e,int target)const{
        const V delta=party[target].p-e.p;
        const float radius=noticeRadius()+(e.mind.victim==target?1.5f:0.f);
        return delta.dot(delta)<=radius*radius&&clear(e.p,party[target].p);
    }
    void noticeCaster(Actor& e,int caster){
        auto& m=e.mind;
        if(caster<0||caster>=partySize()||!hordeCanHunt(party[caster]))return;
        // Ranged and lingering spells must not pull a whole distant pack.
        if(nativeShore&&e.type<2&&!finishingWave()&&!nearbyTarget(e,caster))return;
        // A fresh hit gets a reaction. A lingering field cannot turn the
        // whole crowd around on every damage tick.
        if(m.grudge>0||m.swipeLeft>0||m.followup)return;
        m.victim=caster;m.grudge=1.2f+.014f*roll(110);
        m.check=.3f;m.idle=false;m.seen=party[caster].p;m.search=1.25f;
    }
    void readHordeAttention(Actor& e){
        auto& m=e.mind;
        int chosen=-1;
        float best=1e6f;
        int busy[4]={};
        for(const auto& other:dead)
            if(&other!=&e&&other.hp>0&&other.mind.victim>=0)++busy[other.mind.victim];
        for(int i=0;i<partySize();i++){
            const auto& a=party[i];
            if(!hordeCanHunt(a))continue;
            const V delta=a.p-e.p;
            const float dist=delta.length();
            if(nativeShore&&(e.type<2||finishingWave())){
                // When the queue is empty, bring stragglers around walls
                // using the existing navigation graph. Prefer living humans.
                if(!finishingWave()){
                    if(!nearbyTarget(e,i))continue;
                    if(busy[i]>=3&&dist>1.5f)continue;
                }
                float score=dist+busy[i]*.85f-(m.victim==i?1.f:0.f);
                if(finishingWave()&&i>=localPlayers)score+=100.f;
                if(score<best){best=score;chosen=i;}
                continue;
            }
            const bool noisy=a.casting>0||a.moving>.6f;
            const bool seen=dist<19&&clear(e.p,a.p);
            const bool facing=delta.dot(e.dir)>-.18f*dist;
            const bool sensed=seen&&(dist<3.5f||(facing&&dist<10.5f)||(noisy&&dist<14.5f));
            if(m.victim<0&&m.notice>0&&!sensed)continue;
            if(m.victim<0&&m.notice>.5f&&dist>4.5f)continue;
            if(!seen&&m.search>0&&i!=m.victim)continue;
            // With no recent noise or sight, investigate the last position.
            // A later sweep picks up the trail so hidden stragglers rejoin.
            if(m.victim>=0&&!seen&&dist>9&&!noisy&&m.search<=0&&m.grudge<=0)continue;
            float score=dist+(seen?0:7.f)+low(7.f,busy[i]*.8f);
            if(m.favourite==i)score-=2.5f;
            if(m.victim==i)score-=m.grudge>0?6.5f:2.1f;
            if(noisy&&seen)score-=1.25f;
            if(dist<1.34f&&seen)score-=10.f;
            if(score<best){best=score;chosen=i;}
        }
        if(chosen>=0){
            const bool visible=clear(e.p,party[chosen].p);
            if(visible||m.victim!=chosen||m.search<=0){
                m.seen=party[chosen].p;
                m.search=visible?1.4f:0;
            }
            m.victim=chosen;m.idle=false;
        }else if(m.victim>=0){
            m.victim=-1;m.notice=1.2f+roll(140)*.01f;
        }
        if(m.victim<0){
            m.drift=bearings[roll(12)];m.idle=roll(4)==0;
        }
        m.check=m.victim<0?.7f+roll(80)*.01f:.38f+roll(80)*.008f;
        if(nativeShore&&e.type<2)m.check=.22f+.003f*roll(40);
    }
    V avoidLair(V from,V to)const{
        return fearLair()&&fearedRoom(to)&&!fearedRoom(from)?from:to;
    }
    void fleeDragon(Actor& e,float dt){
        e.mind.victim=-1;e.mind.check=e.mind.grudge=e.mind.search=0;
        e.casting=e.mind.shoveLeft=0;
        if(e.entrySlot){retreatEntry(e,dt);return;}
        // Bolt away first, then take a path out of the occupied room.
        // If the dragon reached the starting court, head for its old nest.
        const bool inside=fearedRoom(e.p);
        V heading=(e.p-panicOrigin()).unit();
        if(heading.dot(heading)<.5f)heading=e.mind.flank;
        if(inside&&!(dragon.state==11&&dragon.elapsed<.6f))
            heading=pursue(e.p,map==1?V{0,32}:dragonRegion(dragon.p)<0?dragon.lair:V{0,9},&escapeRoutes);
        const float stride=high(5.f,e.speed*1.5f)*dt;
        V next=avoidLair(e.p,slide(e.p,heading*stride));
        // A runner facing a partition can still bolt along it.
        if(!inside&&(next-e.p).length()<stride*.4f){
            V side={-heading.z,heading.x};
            if(side.dot(e.dir)<0)side=side*-1;
            for(int i=0;i<2;i++){
                V candidate=avoidLair(e.p,slide(e.p,side*stride));
                if((candidate-e.p).length()>stride*.5f){next=candidate;break;}
                side=side*-1;
            }
        }
        const V step=next-e.p;
        e.moving=clamp(step.length()/high(.001f,stride),0,1);
        if(e.moving>.01f)e.dir=step.unit();
        e.p=next;
    }
    static constexpr float SwipeWindup=.36f;
    // Seconds and strike sectors are shared with the native pose, floor
    // warning and head indicator. A return swing has its own full tell.
    static constexpr float SwipeRecovery=.38f;
    static float swipeWindup(const Actor& e){
        if(e.type==2)return e.mind.combo?.55f:.70f;
        return e.mind.combo?(e.type==1?.33f:.52f):SwipeWindup;
    }
    static float swipeReach(const Actor& e){
        if(e.type==2)return e.mind.combo?2.1f:1.95f;
        return e.mind.combo&&e.type==1?1.44f:1.34f;
    }
    static float swipeCos(const Actor& e){
        if(e.type==2)return e.mind.combo?.12f:.73f;
        if(e.type==1)return e.mind.combo?.6f:.5f;
        return e.mind.combo?.35f:.45f;
    }
    bool inSwipe(const Actor& e,V target)const{
        const V delta=target-e.p;
        const float d=delta.length();
        return d<swipeReach(e)&&delta.dot(e.dir)>=swipeCos(e)*d&&clear(e.p,target);
    }
    void startSwipe(Actor& e,bool combo){
        auto& m=e.mind;
        m.combo=combo;
        if(!combo&&e.type==0)m.alternate=!m.alternate;
        m.swipeLeft=swipeWindup(e);
        // End each sequence with an opening for a counterattack. A miss
        // never allows an instant retry even if the wizard steps back in.
        const float rest=e.type==2?1.02f:e.type==1?.48f:.78f;
        e.attack=m.swipeLeft+rest/(m.gait*.7f+.3f);
    }
    void shamble(Actor& e,float dt,const V* neighbours,int count){
        e.hurt=decay(e.hurt,dt);e.stun=decay(e.stun,dt);e.hex=decay(e.hex,dt);
        e.casting=decay(e.casting,dt);e.attack=decay(e.attack,dt);e.moving=0;
        if(e.stun>0||e.mind.shoveLeft>0||hordeFleeing()){
            e.mind.swipeLeft=0;e.mind.followup=false;
            if(nativeCombat)e.casting=0;
        }
        if(hordeFleeing()){
            fleeDragon(e,dt);
            return;
        }
        // Integrate an easing shove in simulation time so knockback covers
        // the same distance at different frame rates. Slide against walls.
        if(e.mind.shoveLeft>0){
            const float before=e.mind.shoveLeft;
            const float after=decay(before,dt);
            e.mind.shoveLeft=after;
            const V push=e.mind.shove*((before*before-after*after)/(ShoveTime*ShoveTime));
            e.p=avoidLair(e.p,slide(e.p,push));
            return;
        }
        if(e.stun>0)return;
        if(e.entrySlot){advanceEntry(e,dt);return;}
        if(map==4&&e.type==2&&(bellBraced(e)||(ink.phase&&regent(e))))return;
        auto& m=e.mind;
        m.notice=decay(m.notice,dt);m.grudge=decay(m.grudge,dt);m.search=decay(m.search,dt);
        m.check-=dt;
        // Commit the swing to its original direction. A sidestep, wall,
        // stun or knockback can save a wizard during the raised-arm pose.
        if(m.swipeLeft>0){
            m.swipeLeft=decay(m.swipeLeft,dt);
            if(m.swipeLeft>0)return;
            e.casting=SwipeRecovery;
            if(m.victim>=0&&hordeCanHunt(party[m.victim])){
                const int who=m.victim;
                const bool evasive=who<localPlayers&&player(who).dodgeLeft>0;
                if(inSwipe(e,party[who].p)){
                    // A walker alternates a single rake with rake/backhand.
                    // Runners hook and cross. A brute slams then sweeps.
                    const float damage=e.type==2?35:14+low(10,wave*.7f);
                    m.followup=!m.combo&&!evasive&&(e.type==1||e.type==2||(e.type==0&&m.alternate));
                    wound(who,e.p,m.combo?damage*.65f:damage,false,int(&e-dead));
                }else if(evasive&&inSwipe(e,player(who).dodgeFrom)){
                    perfectEscape(who,e.p);
                }
            }
            return;
        }
        if(nativeCombat){
            if(e.casting>0)return;
            if(m.followup){
                m.followup=false;
                // No pivot, retarget or pursuit during the chain. Stepping
                // clear during recovery prevents the second strike entirely.
                if(m.victim>=0&&hordeCanHunt(party[m.victim])&&inSwipe(e,party[m.victim].p)){
                    startSwipe(e,true);
                    return;
                }
            }
            m.combo=false;
        }
        if(m.check<=0||(m.victim>=0&&!hordeCanHunt(party[m.victim])))readHordeAttention(e);
        const float reach=e.type==2||e.type==4?1.95f:1.34f;
        V desired=m.drift; float stride=m.idle?0.f:(nativeShore&&e.type<2?.25f:.47f);
        if(m.victim>=0){
            const auto& a=party[m.victim];
            V delta=a.p-e.p;float distance=delta.length();
            if(distance<reach&&clear(e.p,a.p)){
                if(distance>.001f)e.dir=delta*(1/distance);
                if(e.attack>.1f&&e.casting<=0&&distance>.25f){
                    // Give a neighbour shoulder room between swings. Keep the
                    // face on the victim as the feet step around the perimeter.
                    const V tangent={-e.dir.z,e.dir.x};
                    float sidestep=0;
                    for(int i=0;i<count;i++){
                        const V gap=e.p-neighbours[i];
                        const float sq=gap.dot(gap);
                        if(sq>.0001f&&sq<1.4f)sidestep+=gap.dot(tangent)*(1.4f-sq);
                    }
                    if(absVal(sidestep)>.12f){
                        const V old=e.p;
                        e.p=avoidLair(old,slide(old,tangent*(clamp(sidestep,-.85f,.85f)*dt)));
                        e.moving=clamp((e.p-old).length()/high(.001f,e.speed*dt),0,1);
                    }
                }
                if(e.attack<=0){
                    if(nativeCombat){startSwipe(e,false);return;}
                    e.attack=(e.type==1?.85f:1.17f)/(m.gait*.7f+.3f);
                    e.casting=.38f;
                    wound(m.victim,e.p,e.type==2?35:e.type==4?26:e.type==3?12:14+low(10,wave*.7f));
                }
                return;
            }
            // Pick an approach bearing when there is room to fan out. At
            // doorways use the common path until the preferred side is clear.
            const V shoulder=a.p+m.flank*low(m.flankWidth,high(.78f*reach,(distance-reach)*.63f));
            if(inBounds(shoulder)&&clear(e.p,shoulder,.42f)&&clear(shoulder,a.p,.42f))
                desired=(shoulder-e.p).unit();
            else if(m.search>0&&!clear(e.p,a.p)&&clear(e.p,m.seen,.42f)&&(m.seen-e.p).dot(m.seen-e.p)>.65f)
                desired=(m.seen-e.p).unit();
            else desired=pursue(e.p,a.p,&partyRoutes[m.victim]);
            stride=1;
        }
        V walk=desired*(e.speed*stride);
        for(int i=0;i<count;i++){
            const V diff=e.p-neighbours[i];
            const float squared=diff.dot(diff);
            if(squared>.000001f&&squared<1.56f){
                const float d=diff.length();
                walk=walk+diff*((1.25f-d)*4.4f/d);
            }
        }
        const float movement=walk.length();
        if(movement>e.speed)walk=walk*(e.speed/movement);
        const V travelStart=e.p;
        e.p=avoidLair(travelStart,slide(e.p,walk*dt));
        const V distanceWalked=e.p-travelStart;
        const float travelled=distanceWalked.length();
        e.moving=clamp(travelled/high(.001f,e.speed*dt),0,1);
        // Turn at a bounded rate, including when the heading reverses.
        V look=travelled>.001f?distanceWalked*(1/travelled):desired;
        if(look.dot(look)>.1f){
            const float side=e.dir.x*look.z-e.dir.z*look.x;
            const float alignment=e.dir.dot(look);
            if(alignment>.985f)e.dir=look;
            else{
                const float turn=clamp(side+(alignment<0?(side<0?-1.f:1.f):0.f),-1,1)*dt*(m.victim<0?2.2f:6.2f);
                e.dir=(e.dir+V{-e.dir.z,e.dir.x}*turn).unit();
            }
        }
    }

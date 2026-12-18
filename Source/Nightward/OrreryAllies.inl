// Read only the current telegraph. Companions can shelter behind a wall
// or stand on a dial, but can't jump, ring it, or reverse a diver's toll.
    struct OrreryDodge {
        int move;
        bool inkLine,glass;
        V end[2];
        const V* bell;
        const V* shelter;
        bool active()const{return move||bell||inkLine||glass;}
    };
    OrreryDodge readOrrery(int who)const{
        OrreryDodge plan={};
        const V here=party[who].p;
        // The bell rest timer allows just one diver to sound at a time.
        for(const auto& b:divers){
            if(!b.slot||(b.phase!=BellDraw&&b.phase!=BellToll)||(b.crossed&(1<<who)))continue;
            if((here-b.center).length()<BellRadius+2)plan.bell=&b.center;
        }
        plan.inkLine=ink.slot&&ink.phase==Inscribe&&(here-ink.origin).length()<ink.length+2;
        // Let the player lure the Newt. Only react once the ring or jaw
        // has a fixed position. A dial turns the eruption harmless.
        if(!newt.grounded&&(newt.phase==Ripple||(newt.phase==Snap&&newt.elapsed<.75f))){
            const float range=newt.phase==Ripple?NewtRadius:NewtReach;
            plan.glass=(here-newt.point).length()<range+2;
        }
        if((dragon.state!=4&&dragon.state!=5)||(court.hits&(1<<who)))return plan;
        if(court.move!=Shears&&court.move!=Starfall&&court.move!=Hammer&&
           (here-dragon.p).length()>court.reach+2)return plan;
        plan.move=court.move;
        if(court.move==Shears){
            // The final two rays from swingShears at t = 1.
            const V lean=V{court.hand.z,-court.hand.x}*(court.slope*(2-.12f));
            plan.end[0]=(court.hand+lean).unit();
            plan.end[1]=(court.hand-lean).unit();
        }else if(court.move==Midnight||court.move==Meridian){
            // A single hand has a safe side for the entire quarter turn.
            // All four together cover the floor. Follow the opening between
            // them when there's no reachable dial during the windup.
            const V aim=dragon.aim;
            const V side=V{aim.z,-aim.x}*(court.serial%2?1.f:-1.f);
            const float t=dragon.state==5?dragon.phase:0;
            const float next=court.move==Midnight?low(1,t+.34f):1;
            plan.end[0]=(aim*(1-next)+side*next).unit();
            const float lead=dragon.state==4?dragon.duration-dragon.elapsed:0;
            float nearest=ResonatorRadius-.35f+lead*7;
            for(const V& pad:Resonators){
                const float d=(pad-here).length();
                if(d>=nearest||resonatorAt(pad)<0||!clear(here,pad,.405f))continue;
                plan.shelter=&pad;nearest=d;
            }
        }
        return plan;
    }
    // Signed clearance to either edge of the approaching sector. Both the
    // rotating hands and the twin mantas sweep less than a half turn.
    float sweptRisk(V offset,V start,V end,float direction)const{
        const float turn=direction>0?1.f:-1.f;
        const float a=(offset.x*start.z-offset.z*start.x)*turn;
        const float b=(offset.z*end.x-offset.x*end.z)*turn;
        return high(0,low(low(a,b),offset.dot(start+end))+court.width+.48f);
    }
    float courtRisk(const OrreryDodge& plan,V here,V p)const{
        const auto& c=court;
        const V delta=p-dragon.p;
        const float distance=delta.length();
        if(plan.move==Shears){
            float risk=0;
            for(int k=0;k<2;k++){
                const V origin=k?c.twin:dragon.p;
                const V off=p-origin;
                if(off.length()<=c.reach+.5f&&clear(origin,p,.02f))
                    risk+=sweptRisk(off,c.blade[k],plan.end[k],k?-c.slope:c.slope);
            }
            return risk;
        }
        if(!clear(dragon.p,p,.02f))return 0;
        if(plan.move==Hammer||plan.move==Starfall){
            float risk=0;
            for(int j=0;j<c.marks;j++)risk+=high(0,c.radius+.55f-(p-c.mark[j]).length());
            return risk;
        }
        if(plan.move==Sunbreak)return high(0,c.radius+.55f-distance);
        if(plan.move==Moonfall){
            // Prefer the inner refuge so the ally can still attack.
            // A distant escort already outside the spell needn't cross it.
            return distance>c.reach+.55f?0:high(0,distance-c.radius+.55f);
        }
        if(plan.move==Toll){
            // Unlike a player, an ally needs to outrun the entire ring.
            // If it has passed behind cover, don't cross back into it.
            const float front=dragon.state==5?dragon.phase*c.reach:0;
            if((here-dragon.p).length()<front-.24f)return high(0,distance-front+.6f);
            return high(0,c.reach+.7f-distance);
        }
        if(distance>c.reach+.6f)return 0;
        if(plan.move==Undertow){
            const float side=absVal(delta.x*c.hand.z-delta.z*c.hand.x);
            return high(0,low(delta.dot(c.hand)+.25f,c.width-side)+.55f);
        }
        if(resonatorAt(p)>=0)return 0;
        if(plan.shelter)return (p-*plan.shelter).length()-ResonatorRadius+.5f;
        const float turn=c.serial%2?1.f:-1.f;
        float risk=sweptRisk(delta,c.hand,plan.end[0],turn);
        if(plan.move==Midnight){
            const V side={delta.z,-delta.x};
            risk+=sweptRisk(delta*-1,c.hand,plan.end[0],turn)
                 +sweptRisk(side,c.hand,plan.end[0],turn)
                 +sweptRisk(side*-1,c.hand,plan.end[0],turn);
        }
        return risk;
    }
    float orreryRisk(const OrreryDodge& plan,int who,V p)const{
        float risk=plan.move?courtRisk(plan,party[who].p,p):0;
        if(plan.bell){
            const float depth=BellRadius+.5f-(p-*plan.bell).length();
            if(depth>0&&clear(*plan.bell,p))risk+=depth*(plan.move?.35f:1);
        }
        if(plan.inkLine&&inkContact(p))risk+=InkWidth+.5f-absVal((p-ink.origin).dot({ink.line.z,-ink.line.x}));
        if(plan.glass){
            const V offset=p-newt.point;
            const float radius=newt.phase==Ripple?NewtRadius:NewtReach;
            float depth=radius-offset.length();
            if(newt.phase==Snap){
                // Choose the nearest edge of the jaw cone or its outer arc.
                const float side=absVal(offset.x*newt.facing.z-offset.z*newt.facing.x);
                const float sine=squareRoot(1-NewtCos*NewtCos);
                depth=low(depth,offset.dot(newt.facing)*sine-side*NewtCos);
            }
            if(depth>-.5f&&clear(newt.point,p,.02f))risk+=depth+.5f;
        }
        return risk;
    }

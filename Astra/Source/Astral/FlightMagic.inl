// Stormflight in track space. The simulation owns every release, hit,
// stun and round of sentry ammunition. The local effects use its clock so
// pausing never duplicates a projectile or advances an impact animation.
using FSkyRider=Night::Stormflight::Rider;
FLinearColor FlightPigment(int school)const{
    static const FLinearColor shades[]={{.08f,.67f,1.f},{1.f,.19f,.024f},{.071f,.89f,.26f},{.62f,.12f,.99f}};
    return shades[school&3];
}

// A tapering three-column ribbon costs one transient surface strip. The
// soft edges keep thin contrails readable at the far end of the chase.
void SkyCurl(FVector start,FVector end,float width,float from,float to,float angle,
             float twist,int school,float strength){
    const FVector axis=end-start;
    if(axis.SizeSquared()<.0001||strength<.003f)return;
    const FQuat q=axis.Rotation().Quaternion();
    const FVector across=q.GetRightVector(),up=q.GetUpVector();
    FLinearColor hue=FlightPigment(school),clear=hue;
    clear.A=0;
    const int segments=Fast?8:15;
    for(int j=0;j<=segments;j++){
        const float u=float(j)/segments,a=angle+u*twist;
        const FVector outward=across*FMath::Cos(a)+up*FMath::Sin(a);
        const FVector pt=start+axis*u+outward*(from+(to-from)*u);
        const FVector wide=(outward+up*.44f)*(width*(1-u*.73f));
        hue.A=strength*(1-u*u);
        Plasma.Vertex(pt-wide,clear);Plasma.Vertex(pt,hue);Plasma.Vertex(pt+wide,clear);
        if(j)Plasma.Row(3);
    }
}

void WingSpell(FVector at,FVector direction,int school,int slot,float size,float phase){
    const bool special=slot>0;
    FRotator pose=direction.Rotation();
    const FQuat q=pose.Quaternion();
    const FVector right=q.GetRightVector(),up=q.GetUpVector();
    auto shape=[&](const char* mesh,FVector p,FVector scale,float roll){
        Put(mesh,p,FRotator(pose.Pitch,pose.Yaw,pose.Roll+roll),scale*size);
    };
    const float motion=ReduceMotion?.42f:1.f;
    const float a=phase*motion;
    const float spin=FMath::RadiansToDegrees(a);
    const float force=ReduceFlashes?.34f:.76f;
    const FVector tail=at-direction*(size*(special?3.04f:2.19f));
    const FRotator pointed=FRotationMatrix::MakeFromZ(direction).Rotator();
    if(school==0){
        // Faceted ice needle, its star rotates perpendicular to the shot.
        Put("FXGlacier",at-direction*size*.49,pointed,FVector(.56,.56,1.49)*size);
        Put("FXCompass",at-direction*size*.31,FRotationMatrix::MakeFromXZ(
            right*FMath::Sin(a)+up*FMath::Cos(a),direction).Rotator(),FVector((special?.63:.32)*size));
        for(int s:{-1,1})SkyCurl(at,tail,.12f*size,0,.38f*size,a+(s<0?PI:0.f),4.35f,0,force);
        if(special){
            const int blades=slot==2?6:slot==3?4:slot==4?5:3;
            for(int k=0;k<blades;k++){
                const float turn=a+2*PI*k/blades;
                const FVector radial=right*FMath::Sin(turn)+up*FMath::Cos(turn);
                Put("FXGlacier",at+radial*size*.46-direction*size*.94,
                    FRotationMatrix::MakeFromZ(direction-radial*.27).Rotator(),FVector(.39,.39,slot==6?2.41:.89)*size);
            }
        }
    }else if(school==1){
        // A hot coal with a corkscrew wake. Furnace Heart has its own
        // articulated phoenix, with a wing downstroke at the instant of fire.
        if(slot==9){
            shape("FXPhoenix",at,FVector(.73),0);
            for(int s:{-1,1})shape("FXPinion",at,FVector(.73,s*.73,.73),s*42*FMath::Sin(a));
        }else{
            shape("FXBasalt",at,FVector(special?.99:.66),spin);
            Put(Gems(5),at+direction*(.13*size),pointed,FVector(.17,.17,.32)*size);
            for(int k=0;k<(Fast?2:4);k++){
                const float turn=a+k*PI*.5f;
                const FVector c=at+(right*FMath::Cos(turn)+up*FMath::Sin(turn))*(size*.181);
                Put("FXTorch",c,FRotationMatrix::MakeFromZ(-direction).Rotator(),FVector(.47,.47,.83+.15*k)*size);
            }
        }
        for(int k=0;k<(special?3:2);k++)SkyCurl(at,tail,.41f*size,.08f*size,
            (slot==2?.77f:.31f)*size,a+2.0944f*k,-6,1,force);
    }else if(school==2){
        // A living dart, notched leaflets and a seed head on heavier shots.
        Put(Gems(2),at,pointed,FVector(.13,.13,.54)*size);
        if(special)Put("FXLotus",at,pointed,FVector(.73*size));
        for(int k=0;k<(special?5:3);k++){
            const float turn=a+2*PI*k/(special?5:3);
            const FVector dir=-direction+(up*FMath::Cos(turn)+right*FMath::Sin(turn))*(special?.62:.34);
            Put("FXFrond",at,dir.Rotation(),FVector(.99,.64,.83)*size);
        }
        SkyCurl(at,tail,.16f*size,0,.29f*size,a,6,2,force);
    }else{
        // Two ghost threads split, cross and reunite behind the blade.
        if(slot==9||slot==1){
            shape(slot==9?"FXEdge":"FXTalon",at-direction*size*.52,FVector(1.79,1.54,1.14),spin*.3f);
        }else if(special){
            shape("FXMask",at,FVector(.56),0);shape("FXOmen",at,FVector(.56),0);
        }else{
            shape("FXLuna",at,FVector(.53),spin*.63f);
            Put("LObsidian",at,pointed,FVector(.14,.14,.45)*size);
        }
        for(int s:{-1,1})SkyCurl(at,tail,.26f*size,.25f*size,.036f*size,
            a+(s<0?PI:0.f),8,3,force);
    }
}

void WingSentry(const FSkyRider& p,FVector root,const FQuat& q,FVector foe,float clock){
    const auto& gun=p.sentry;
    const float grow=FMath::SmoothStep(0.f,.64f,float(gun.elapsed));
    const float flight=FMath::Clamp(float(gun.flight)/Night::SentryFlight,0.f,1.f);
    const float recoil=flight*flight;
    const FVector pod=root+q.RotateVector(FVector(.64,1.51,1.97+.12*FMath::Sin(clock*3.6)));
    const FVector dir=(foe-pod).GetSafeNormal();
    const auto aim=dir.Rotation();
    for(int side:{-1,1}){
        auto flap=aim;
        flap.Roll+=side*31*FMath::Sin(clock*12);
        Put("FXAurora",pod,flap,FVector(.32,.35*side,.39)*grow);
    }
    const auto barrel=pod-dir*(.1*recoil);
    for(auto key:{"FXSpitter","FXPollen"})Put(key,barrel,aim,FVector(.48f*grow));
    if(flight<=0)return;
    const FVector mouth=barrel+dir*.58;
    Put("FXLotus",mouth,FRotationMatrix::MakeFromZ(dir).Rotator(),FVector(.31f*recoil));
    const auto seed=FMath::Lerp(mouth,foe,1.f-flight);
    Put(Gems(2),seed,FRotationMatrix::MakeFromZ(dir).Rotator(),FVector(.12,.12,.23));
    SkyCurl(seed,seed-dir*FMath::Min(4.,(seed-mouth).Size()),.11f,0,.12f,clock*8,3,2,.73f);
}

void WingContact(const FSkyRider& p,int slot,FVector foe,float since,float range){
    const auto& spell=p.spell(slot);
    const int school=p.wizard,key=school*10+slot;
    const bool chase=Sky.stage==Night::Stormflight::Race;
    const bool longCast=spell.kind==Night::vortex||spell.kind==Night::storm;
    const float delay=!chase&&spell.kind==Night::meteor?spell.duration:0.f;
    const float span=(!chase&&longCast)?spell.duration:(!chase&&spell.kind==Night::curse)?
        FMath::Min(Sky.target.hex+since,spell.duration):(slot==0?.24f:slot==8&&school==2?.18f:.59f);
    if(since>=span+delay)return;
    const float elapsed=since-delay;
    const int detail=Fast?3:6;
    const FVector up=FVector::UpVector,right=FVector::RightVector;
    const float reach=range*(Sky.stage==Night::Stormflight::Dragon?1.61f:1.f);
    if(elapsed<0){
        const float fall=since/delay;
        const auto at=foe+up*((1-fall*fall)*9.2*range);
        Put(school?"FXHammer":"FXGlacier",at,FRotator(since*260,38,school?33:162),FVector(1.37*reach));
        SkyCurl(at,at+up*3.59,.37f*reach,.17f,.75f,since*5,4,school,.56f);
        return;
    }
    const float u=elapsed/span;
    const float pulse=longCast&&!chase?FMath::Frac(elapsed*2):u;
    const float wave=1-(1-pulse)*(1-pulse),light=ReduceFlashes?.44f:1.f;
    const float e=FMath::Min(1.f,(1-u)*8)*reach;
    const float radius=(slot==0?.76f:1.62f)*reach;
    if(since<.49f||longCast){
        for(int j=0;j<detail;j++){
            const float a=j*2*PI/detail+since*1.1f;
            const FVector dir=right*FMath::Sin(a)+up*FMath::Cos(a);
            const auto pt=foe+dir*(wave*radius);
            Ray(pt,pt+dir*((1-pulse)*.51*radius),j%3?school:school==0?6:5,(1-pulse)*light*e*1.81f);
        }
    }
    if(slot==0||key==28)return;
    const float spin=ReduceMotion?0.f:since*195.f;
    switch(key){
    case 2:case 4:
        for(int j=0;j<detail;j++){
            const float t=j*2*PI/detail+since;
            const auto dir=up*FMath::Cos(t)+right*FMath::Sin(t);
            const auto pt=foe+dir*e*(key==2?1.5:1.)+up*(key==2?0.:e*2.81*(1-pulse));
            Put("FXGlacier",pt,FRotationMatrix::MakeFromZ(key==2?-dir:-up).Rotator(),FVector(.87*e));
        }
        break;
    case 3:case 37:
        for(int side:{-1,1}){
            const FVector end=foe+right*(side*radius);
            Put(key==3?"FXCompass":"FXMask",end,FRotator(key==3?90:0,180,spin),FVector(.48*e));
            SkyCurl(end,foe,.23f*e,.13f,.29f,spin*.05f,5,school,.69f);
        }
        break;
    case 8:case 32:
        for(int side:{-1,1})SkyCurl(foe-FVector(.4,0,0),foe+FVector(.4,0,0),.23f*e,
            radius*1.17f,.03f,side*PI*.5f+spin*.021f,9,school,.72f);
        break;
    case 9:{
        const auto at=foe+(right*2.1+up*1.39)*reach;
        const auto dir=(foe-at).GetSafeNormal();
        const FRotator r=dir.Rotation();
        for(auto mesh:{"FXWyrm","FXCryolight"})Put(mesh,at,r,FVector(.74*e));
        Put("FXJaw",at,FRotator(r.Pitch-18*pulse,r.Yaw,0),FVector(.74*e));
        SkyCurl(at,foe,.42f*e,.05f,.6f*e,spin*.092f,5,0,.82f);
        break;
    }
    case 14:
        Put("FXBell",foe+up*radius,FRotator(0,0,37*FMath::Sin(u*7)),FVector(1.13*e));
        break;
    case 17:case 26:case 33:case 35:
        Put(key==17?"FXTorch":key==26?"FXLotus":key==33?"FXObol":"FXMute",
            foe+up*(radius+.12*FMath::Sin(since*4)),FRotator(0,180,spin*.36f),FVector(.82*e));
        break;
    case 16:case 18:
        for(int k=0;k<detail;k++)Put("FXTorch",foe+(right*(.34*(k-detail/2))-up*.44)*e,
            FRotator(0,k*82,0),FVector(e*(.5+.56*FMath::Abs(FMath::Cos(k+5*since)))));
        break;
    case 22:case 24:case 27:case 29:
        for(int j=0;j<detail;j++){
            const float angle=j*2*PI/detail+since;
            const FVector dir=right*FMath::Cos(angle)+up*FMath::Sin(angle);
            const auto axis=FRotationMatrix::MakeFromZ(-dir).Rotator();
            const auto pos=foe+dir*radius*(key==24?wave:1.);
            if(key==24||key==27)Put("FXFrond",pos,dir.Rotation(),FVector(.67*e));
            else Put("FXVine",pos,axis,FVector(.39,.39,.51+.23*pulse)*e);
        }
        break;
    case 31:case 39:
        for(int n=0;n<(key==31?3:1);n++)Put(key==31?"FXTalon":"FXEdge",
            foe+right*((wave-.75)*radius*2)+up*(n*.29*reach),
            FRotator(18,90,41),FVector(key==31?.91:3.,1,1)*e);
        break;
    case 34:
        for(auto mesh:{"FXFerry","FXLantern"})Put(mesh,foe+right*((u-.5)*radius*3),
            FRotator(4,98,16),FVector(.88*e));
        break;
    case 38:
        for(int side:{-1,1}){
            const auto mask=foe+right*(side*radius)+up*(.39*FMath::Cos(since*3+side));
            for(auto mesh:{"FXMask","FXOmen"})Put(mesh,mask,FRotator(-8,180+42*side,7*side),FVector(.62*e));
            Put("FXTalon",mask-right*(side*e*wave),FRotator(-5,-90*side,13),FVector(.78*e));
        }
        break;
    default:Band(foe,wave*radius,school,FRotator(90,0,spin),1.2f*light*(1-u));break;
    }
}

void WingAura(const FSkyRider& p,int index,FVector root,const FQuat& q){
    const int school=p.wizard;
    const bool localView=Eyes==index;
    const float clock=Sky.time,turn=ReduceMotion?0.f:clock*2.9f;
    const FVector up=q.GetUpVector(),right=q.GetRightVector(),nose=q.GetForwardVector();
    const auto center=root+up*1.59;
    if(p.shield>0||p.guard>0){
        const float fade=FMath::Min(1.f,FMath::Max(p.guard,p.shieldTime)*5);
        const int n=Fast?5:8;
        for(int j=0;j<n;j++){
            const float a=j*2*PI/n+turn*.68f;
            const FVector radial=right*FMath::Cos(a)+up*FMath::Sin(a);
            const FVector point=center+radial*1.48+nose*(.18+.53*FMath::Sin(a*3+turn));
            if(localView&&point.Z>root.Z+2.48)continue;
            const FRotator shape=FRotationMatrix::MakeFromXZ(nose,radial).Rotator();
            if(school==0)Put("FXCompass",point,shape,FVector(.24*fade));
            if(school==1)Put(p.shield>0?"FXScute":"FXTorch",point,shape,FVector(.56*fade));
            if(school==2)Put("FXFrond",point,shape,FVector(.56*fade));
            if(school==3)Put("FXLuna",point,shape,FVector(.46*fade));
        }
        if(!localView)for(int side:{-1,1})
            SkyCurl(center-nose*1.05,center+nose*1.53,.12f,1.35f,1.11f,turn+side*PI*.5f,4.4f,school,fade*.76f);
    }
    // The rider's wand settles before a bolt crosses the course. Retain
    // its school-specific afterimage across that gap, even on a miss.
    const int slot=p.lastSlot;
    const float age=FMath::Max(0.f,p.spell(slot).cooldown-p.cooldown[slot]);
    const float lifetime=slot?.5f:.36f;
    if(p.cooldown[slot]>0&&age<lifetime){
        const float k=age/lifetime;
        const float fade=1-FMath::SmoothStep(.1f,1.f,k);
        const auto wand=localView?root+FVector(1.43,.57,2.33):
            (WandPoint[index]-(root+up*2.16)).SizeSquared()<2.28?WandPoint[index]:root+up*2.51+right*.42+nose*.59;
        const float spread=(localView?.36f:1.f)*(slot?1.16f:.97f);
        const float spin=(ReduceMotion?1.14f:3.7f)*k;
        const float strength=fade*(ReduceFlashes?.33f:.87f);
        const auto end=wand+nose*(.91+k*1.97);
        for(int side:{-1,1})SkyCurl(wand,end,.16f*spread,.025f,.41f*spread*k,
            side*PI*.5f+spin,3.8f,school,strength);
        const int n=Fast?3:5;
        for(int j=0;j<n;j++){
            const float angle=2*PI*j/n+spin;
            const auto ray=right*FMath::Cos(angle)+up*FMath::Sin(angle);
            const auto at=wand+ray*spread*(.13+.48*k)+nose*(.15+k*(1.91-.22*j));
            const auto look=FRotationMatrix::MakeFromZ(nose+ray*.32).Rotator();
            const float r=spread*fade;
            if(school==0)Put("FXGlacier",at,look,FVector(.18,.18,.34)*r);
            if(school==1)Put(Gems(j%2?5:1),at,look,FVector(.069,.069,.24)*r);
            if(school==2)Put("FXFrond",at,look,FVector(.35,.27,.38)*r);
            if(school==3)Put("FXLuna",at,look,FVector(.19*r));
        }
    }
    if(p.turbo>0||p.haste>0||p.drift>.18f){
        const bool active=p.turbo>0||p.haste>0;
        const float strength=FMath::Min(1.f,active?FMath::Max(p.turbo,p.haste)*5:p.drift);
        const float reach=active?4.75f:1.63f;
        for(int side:{-1,1}){
            const auto crest=center+right*(1.19*side)-up*.21;
            const auto end=crest-FVector(reach,side*.26+p.vx*.12,p.vy*.11);
            SkyCurl(crest,end,.21f,.046f,.21f,side*.74f+turn,3,school,strength*.68f);
            SkyCurl(crest,end,.063f,.02f,.21f,side*1.74f+turn,3,school,strength);
        }
    }
}

void WingSupport(const FSkyRider& caster,int slot,float since){
    const auto& spell=caster.spell(slot);
    const bool orchard=spell.kind==Night::sanctuary;
    const float span=orchard?spell.duration:1.19f;
    if(since>=span)return;
    const float u=since/span;
    const float rise=orchard?FMath::Frac(since*2):u;
    const float size=FMath::SmoothStep(0.f,.17f,since)*FMath::SmoothStep(0.f,.25f,span-since);
    const bool ice=caster.wizard==0;
    const float spin=ReduceMotion?0.f:Sky.time*2.34f;
    for(int j=0;j<Sky.count;j++){
        if(Sky.players[j].hp<=0)continue;
        const auto& foot=SkyFeet[j];
        // The wake and healing blossoms follow each beneficiary rather than
        // collapsing all the pulses into a single point on the caster.
        const bool eye=Eyes==j;
        const float depth=eye?2.65f:.19f;
        const float height=eye?1.46f:1.06f;
        if(!eye)Band(foot+FVector(0,0,.31+1.36*rise),1.29f,
            caster.wizard,FRotator::ZeroRotator,(1-rise)*size*.77f);
        for(int s:{-1,1}){
            const FVector at=foot+FVector(depth,s*(1.22+.15*FMath::Cos(spin)),height+.55*rise);
            if(ice){
                Put("FXAurora",at,FRotator(0,0,s*29*FMath::Sin(spin)),FVector(.6,.6*s,.6)*size);
            }else{
                const bool bloom=spell.kind==Night::heal||orchard;
                Put(bloom?"FXLotus":"FXFrond",at,FRotator(-8,spin*29,22*s),FVector(size*(bloom?.52f:.74f)));
                if(orchard&&!eye)Put("FXArbor",at-FVector(0,0,1.38),FRotator(0,s*50,0),FVector(.61f*size));
            }
            SkyCurl(at,at+FVector(-1.42,.42*s,.71),.12f,.06f,.19f,s*spin,4,caster.wizard,.49f*size);
        }
    }
}

void FlightMagic(){
    if(!Sky.flying())return;
    const auto foe=AirAt(Sky.target.x,Sky.target.y+1.5f,Sky.target.d);
    const float range=.71f+.019f*Sky.target.d;
    for(int i=0;i<Sky.count;i++){
        const auto& p=Sky.players[i];
        if(p.hp>0){
            const FQuat q=SkyRotations[i].Quaternion();
            WingAura(p,i,SkyFeet[i],q);
            if(p.sentry.active)WingSentry(p,SkyFeet[i],q,foe,Sky.time);
        }
        for(int slot=0;slot<10;slot++){
            if(p.effectAt[slot]<=0)continue;
            const float since=Sky.time-p.effectAt[slot];
            if(since>=10.f)continue;
            const auto kind=p.spell(slot).kind;
            if(kind==Night::heal||kind==Night::haste||kind==Night::sanctuary)WingSupport(p,slot,since);
            else WingContact(p,slot,foe,since,range);
        }
    }
    for(const auto& shot:Sky.shots)if(shot.active&&shot.player>=0&&shot.player<Sky.count){
        const int i=shot.player;
        const auto& p=Sky.players[i];
        const float travel=FMath::SmoothStep(.3f,6.f,shot.d);
        const FVector socket=SkyFeet[i]+SkyRotations[i].RotateVector(FVector(.64,.49,2.49));
        const auto at=AirAt(shot.x,shot.y,shot.d)+(socket-AirAt(p.x,p.y+1.5f,0))*(1-travel);
        const auto tangent=AirAt(shot.x,shot.y,shot.d+1)-AirAt(shot.x,shot.y,shot.d);
        const auto dir=shot.tracking&&Sky.target.d-shot.d>.5f?(foe-at).GetSafeNormal():tangent.GetSafeNormal();
        const float nearFade=Eyes==i?FMath::SmoothStep(.85f,3.87f,shot.d):1.f;
        const float size=(.56f+.022f*shot.d)*(shot.slot>0?1.35f:1.06f)*nearFade;
        if(size>.008f)WingSpell(at,dir,p.wizard,shot.slot,size,shot.d*.17f+i*1.56f+Sky.time*3.1f);
    }
}

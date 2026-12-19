bool Cinema()const{return G.descending()||G.courtScene()||G.whaleScene();}
bool Reversal()const{return G.descending()&&G.crossing.destination==Sim::Eclipse;}
float Transit()const{return 1-G.crossing.left/G.crossingDuration();}
void Echoes(){
    const float t=Transit()*20;
    const int i=FMath::Min(8,int(t/2));
    const int who[]={6,1,2,3,4,5,8,6,1};
    const float rise=FMath::Clamp((t-2*i)*2,0.f,1.f);
    Guardian(who[i],Pos({0,0},2.f*rise-2.f),112,true,.94f,1-rise,0,0);
    if(i==6)Guardian(9,Pos({3,0}),118,true,.94f,0,0,0);
}
template<typename T>T* Component(){
    auto* c=NewObject<T>(Root);Root->AddInstanceComponent(c);
    c->SetMobility(EComponentMobility::Movable);c->RegisterComponent();return c;
}
void SetLights(){
    auto* haze=Component<UExponentialHeightFogComponent>();
    haze->SetFogDensity(.018f);
    haze->SetFogHeightFalloff(.23f);
    haze->SetFogInscatteringColor({.13f,.195f,.29f});
    haze->SetFogMaxOpacity(.72f);
    haze->SetStartDistance(880.f);
    haze->SetFogCutoffDistance(17000.f);
    haze->SetDirectionalInscatteringColor({.82f,.46f,.27f});
    haze->SetDirectionalInscatteringExponent(21.f);
    Sun=Component<UDirectionalLightComponent>();
    Sun->ContactShadowLengthInWS=true;Sun->ContactShadowLength=28.f;
    Rim=Component<UDirectionalLightComponent>();
    Fill=Component<UDirectionalLightComponent>();
    Lantern=Component<UPointLightComponent>();
    Sun->SetWorldRotation(FRotator(-39,145,0));Sun->SetDynamicShadowDistanceMovableLight(4000);
    Rim->SetWorldRotation(FRotator(-22,25,0));Fill->SetWorldRotation(FRotator(58,-70,0));
    Fill->SetCastShadows(false);Rim->SetCastShadows(false);Lantern->SetCastShadows(false);
    Fill->SetLightColor({.29f,.42f,.69f});Fill->SetIntensity(.84f);
    Lantern->SetLightColor({.48f,.76f,1.f});Lantern->SetAttenuationRadius(620);Lantern->SetIntensity(380.f);
    auto& post=Lens->GetCameraComponent()->PostProcessSettings;
    post.bOverride_AutoExposureMethod=post.bOverride_AutoExposureBias=post.bOverride_BloomIntensity=post.bOverride_VignetteIntensity=true;
    post.bOverride_AutoExposureApplyPhysicalCameraExposure=true;post.AutoExposureApplyPhysicalCameraExposure=false;post.AutoExposureMethod=AEM_Manual;post.AutoExposureBias=-.07f;post.BloomIntensity=.68f;post.VignetteIntensity=.38f;
}
void Camera(float dt){
    // Device-local rendering controls only. Keep the warning geometry,
    // simulation and dialogue clocks identical across network seats.
    auto& Post=Lens->GetCameraComponent()->PostProcessSettings;
    Post.BloomIntensity=ReduceFlashes?.08f:.68f;
    Post.bOverride_ColorGainHighlights=ReduceFlashes;
    Post.ColorGainHighlights=FVector4(.69,.69,.69,1.);
    // Keep the silhouette of the moving robe and feet legible at speed.
    Post.bOverride_MotionBlurAmount=true;
    Post.MotionBlurAmount=ReduceMotion?0.f:.12f;
    const bool life=G.won||(G.descending()&&G.crossing.destination==Sim::Heal);
    const int region=life?4:Passage()?(G.crossing.destination==2&&PassageShot()==0?1:G.crossing.destination):G.crossing.depth;
    const FLinearColor sun[]={{1,.56f,.33f},{.34f,.87f,1},{.91f,.39f,.21f},{.83f,.84f,1},{1,.91f,.66f}};
    const FLinearColor rim[]={{.37f,.65f,1},{.2f,.51f,.95f},{.38f,.64f,1},{.86f,.49f,.4f},{.54f,.74f,.95f}};
    Sun->SetLightColor(sun[region]);Sun->SetIntensity(life?5:3.1f);
    Rim->SetLightColor(rim[region]);Rim->SetIntensity(1.65f);
    const auto& a=G.party[Seat];
    const auto& ps=G.player(Seat);
    FVector target=Pos(a.p,1.95f+ps.jumpHeight+WizardLift(Seat)+G.riderLift(Seat)+G.mantaLift(G.manta[Seat].left));
    Lantern->SetWorldLocation((target+FVector(0,0,.5))*100);
    Lantern->SetLightColor(Menu?FLinearColor(1,.79f,.61f):FLinearColor(.48f,.76f,1));
    Lantern->SetIntensity(280.f);
    FRotator rot(Look,Bearing,0);
    FVector eye;
    float fov=Focus?(ReduceMotion?69.f:57.f):80.f;
    if(Test==92){
        const float phase=FMath::Clamp((TravelFrame-1)%120/119.f,0.f,1.f);
        const float angle=Hero%2==0?58.f-49.f*phase: -71.f+46.f*phase;
        target.Z-=.88f;
        eye=target-FRotator(-8.f,angle,0).Vector()*5.16f;
        rot=(target-eye).Rotation();fov=66;
    }else if(Passage()){
        PassageLens(eye,target,fov);rot=(target-eye).Rotation();
    }else if(G.soaring(Seat)&&!Cinema()){
        eye=target-FRotator(-32,Bearing,0).Vector()*7;
        rot=FRotator(-34,Bearing,0);
    }else if(G.whaleScene()){
        // One wide shot across the flight path replaces the three travelling
        // cuts. The whale still crosses the scene and releases her pearls.
        if(ReduceMotion){
            eye=FVector(-22,-4,6);
            target=FVector(6,-1,15);
            fov=85;
        }else NacreCamera(eye,target,fov);
        rot=(target-eye).Rotation();
    }else if(life){
        // Begin over the newly thawed river, then tilt up to the living
        // armillary. Carry the framing through to the victory panel.
        const float t=G.won||ReduceMotion?1.f:Night::clamp(Transit(),0.f,1.f);
        const float u=t*t*(3.f-2.f*t);
        target=Pos({0,-3.f-6.f*u},2.25f+1.15f*u);
        eye=FVector(-14+5*u,ReduceMotion?0.:(2.4-1.55*u)*FMath::Sin(Time*.29f),16.8-9.8*u);
        rot=(target-eye).Rotation();rot.Yaw-=8.f*u;fov=76;
    }else if(Cinema()){
        const bool crossing=G.descending();
        // Use a stationary midpoint framing for the reveal. The camera
        // still tracks each boss and checks walls as it normally would.
        const float t=ReduceMotion?.5f:crossing?Transit():G.dragon.phase;
        const auto& d=G.dragon;
        const V center=Reversal()?V{0,0}:crossing||G.won||G.whaleScene()?a.p:d.p;
        target=Pos(center,crossing?2.1f:1.65f*d.scale);
        float yaw=Reversal()?88+14*t:crossing?240*t:Yaw(d.dir)-29+52*t;
        float distance=Reversal()?11.8f:crossing?8+10*FMath::Sin(PI*t):8.45f*d.scale;
        if(!crossing){
            const float mid[]={0,2.45f,2.73f,3.18f,3.3f,4.49f,3.31f};
            target=ArrivalRoot()+FVector(0,0,mid[d.round]);
            target.Z=FMath::Max(target.Z,double(Height(center)+1.17f));
            if(d.round==4&&G.twinsApart()){
                const FVector other=ArrivalRoot(true)+FVector(0,0,2.95);
                const FVector side=other-target;
                target=(other+target)*.5;
                distance=FMath::Max(15.f,float(side.Size())*.86f+8.5f);
                yaw=side.Rotation().Yaw-90.f+12.f*(t-.5f);
                if((Pos(a.p)-target).Dot(FRotator(0,yaw,0).Vector())<0)yaw+=180;
            }else if(d.round==2||d.round==3)distance+=3.2f;
            if(d.state==12)distance+=3.f;
            // Select an open side of the boss instead of cutting through a gate.
            const float base=yaw;
            for(int i=0;i<12&&d.state!=12&&d.round!=4;i++){
                const float candidate=base+((i%2)?1:-1)*((i+1)/2)*30;
                if(G.clear(center,center+Forward(candidate)*distance,.14f)){yaw=candidate;break;}
            }
        }
        eye=target+FRotator(crossing&&!Reversal()?12+42*FMath::Sin(PI*t):d.state==12?4:d.round==4?16:10,yaw,0).Vector()*distance;
        rot=(target-eye).Rotation();fov=Reversal()?67:60;
    }else if(LiveFirst()){
        eye=target-FVector(0,0,.28);
    }else{
        float distance=Focus&&!ReduceMotion?3.4f:4.75f;
        const V back=Forward(Bearing)*-1;
        while(distance>.36f&&!G.clear(a.p,a.p+back*distance,.13f))distance-=.14f;
        eye=target-rot.Vector()*distance+FVector(0,0,.62);
        eye.Z=FMath::Max(eye.Z,double(Height({float(eye.Y),float(-eye.X)}))+.34);
    }
    FVector lockAt;
    if(!Reading()&&FocusContact(lockAt)){
        // The boom can be shortened and raised by a bank. Resolve parallax
        // from that final eye, including the current animation sample.
        const auto sight=(lockAt-eye).Rotation();
        const float err=FMath::Abs(FMath::FindDeltaAngleDegrees(float(rot.Yaw),float(sight.Yaw)));
        if(err<18.f)rot=sight;
        if(G.player(Seat).target==Night::MaxDead){
            const float near=FMath::Clamp((12.f-float((lockAt-eye).Size()))/8.f,0.f,1.f);
            fov+=near*(ReduceMotion?9.f:21.f);
        }
    }
    if(Reading()){
        // Compose around the centre of the uncovered half. Pull back
        // for wide spells so the book can't hide one of the two summons.
        if(!LiveFirst()){
            const bool wide=G.spell(Spell).radius>4.f||Spell==9;
            eye=Pos({-2.35f,wide?11.6f:10.2f},wide?4.55f:3.75f);
            rot=(Pos({0,1.4f},1.19f)-eye).Rotation();
        }
        fov=LiveFirst()?92:79;
        rot.Yaw-=FMath::RadiansToDegrees(FMath::Atan(.52f*FMath::Tan(FMath::DegreesToRadians(fov*.5f))));
    }
    Lens->SetActorLocationAndRotation(eye*100,rot);Lens->GetCameraComponent()->SetFieldOfView(fov);
}

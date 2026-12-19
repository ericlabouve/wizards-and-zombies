bool Cinema()const{return (InSky()&&!Sky.flying())||(G.adventure&&G.dialogue)||(G.map<3&&SurvivalBossMovie())||G.descending()||G.courtScene()||G.whaleScene();}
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
#include "Director.inl"
#include "CouchLens.inl"
void Camera(float dt){
    // Device-local rendering controls only. Keep the warning geometry,
    // simulation and dialogue clocks identical across network seats.
    auto& Post=Lens->GetCameraComponent()->PostProcessSettings;
    Post.BloomIntensity=ReduceFlashes?.08f:.68f;
    Post.bOverride_ColorGainHighlights=ReduceFlashes;
    Post.ColorGainHighlights=FVector4(.69,.69,.69,1.);
    // Keep the silhouette of the moving robe and feet legible at speed.
    Post.bOverride_MotionBlurAmount=true;
    Post.MotionBlurAmount=ReduceMotion?0.f:Blur*.06f;
    Post.bOverride_ColorSaturation=true;
    Post.ColorSaturation=FVector4(1.,1.,1.,1.);
    Post.VignetteIntensity=.38f;
    if(Cinema()||Reading()||G.soaring(Seat)||G.won)RigView={};
    const bool life=G.won||(G.descending()&&G.crossing.destination==Sim::Heal);
    const int region=G.map<3?(G.map==0?3:G.map==1?2:4):G.adventure?(G.meadowActive?4:1):life?4:Passage()?(G.crossing.destination==2&&PassageShot()==0?1:G.crossing.destination):G.crossing.depth;
    const FLinearColor sun[]={{1,.56f,.33f},{.34f,.87f,1},{.91f,.39f,.21f},{.83f,.84f,1},{1,.91f,.66f}};
    const FLinearColor rim[]={{.37f,.65f,1},{.2f,.51f,.95f},{.38f,.64f,1},{.86f,.49f,.4f},{.54f,.74f,.95f}};
    Sun->SetLightColor(sun[region]);Sun->SetIntensity(life?5:3.1f);
    Rim->SetLightColor(rim[region]);Rim->SetIntensity(1.65f);
    Fill->SetIntensity(InSky()?1.42f:.84f);
    const auto& a=G.party[Seat];
    const auto& ps=G.player(Seat);
    FVector target=Pos(a.p,1.95f+ps.jumpHeight+WizardLift(Seat)+G.riderLift(Seat)+G.mantaLift(G.manta[Seat].left));
    // The high lantern leaves a nearly black band under Elara's wide brim.
    // Bring the existing light forward to eye level on foot. Preserve the
    // overhead falloff for first-person hands, shared views and movie rigs.
    const bool faceFill=!LiveFirst()&&!CouchView()&&!Cinema()&&!InSky()&&!InDraw()&&a.hp>0;
    const FVector bounce=faceFill?FVector(-.83*a.dir.z+.15*a.dir.x,.83*a.dir.x+.15*a.dir.z,-.076):FVector(0,0,.5);
    Lantern->SetWorldLocation((target+bounce)*100);
    Lantern->SetLightColor(faceFill?FLinearColor(1,.87f,.78f):Menu?FLinearColor(1,.79f,.61f):FLinearColor(.48f,.76f,1));
    Lantern->SetIntensity(280.f);
    if(InSky()&&!Sky.flying()){
        Lantern->SetWorldLocation((BlackFoot+FVector(-1.9,1.25,3.3))*100);
        Lantern->SetLightColor(FLinearColor(1,.68,.46));Lantern->SetIntensity(1590.f);
    }
    FRotator rot(Look,Bearing,0);
    FVector eye;
    float fov=Focus?(ReduceMotion?69.f:57.f):80.f;
    const bool shared=CouchView();
    auto* lensCamera=Lens->GetCameraComponent();
    lensCamera->bOverrideAspectRatioAxisConstraint=shared;
    if(shared){
        lensCamera->SetAspectRatioAxisConstraint(EAspectRatioAxisConstraint::AspectRatio_MaintainXFOV);
        RigView={};
        CouchLens(dt,eye,rot,fov);
    }else if(InSky()||InDraw()){
        if(InSky())SkyLens(eye,target,fov);else DrawLens(eye,target,fov);
        rot=(target-eye).Rotation();
    }else if(Test==94){
        const float phase=FMath::Clamp(((HordeFrame-1)%168)/167.f,0.f,1.f);
        const bool brute=G.dead[0].type==2;
        const float fall=FMath::SmoothStep(.70f,.88f,phase);
        target=Pos((a.p+G.dead[0].p)*.5f,(brute?1.89f:1.05f)-fall*(brute?.93f:.3f));
        target.X+=fall*(brute?.83f:.65f);
        const float angle=-66.f-33.f*phase;
        eye=target-FRotator(-11.f,angle,0).Vector()*(brute?7.48f:4.92f);
        rot=(target-eye).Rotation();fov=58;
    }else if(PortraitStudy.Active){
        PortraitStudy.Compose(eye,rot,fov);
    }else if(GroomReview&&Test==92){
        target.Z-=Hero==3?.52f:.41f;
        eye=target-FRotator(-8.f,16.f,0).Vector()*2.48f;
        rot=(target-eye).Rotation();fov=43;
    }else if(Test==92){
        const float phase=FMath::Clamp((TravelFrame-1)%120/119.f,0.f,1.f);
        const float angle=TurnReview?160.f:Hero%2==0?58.f-49.f*phase: -71.f+46.f*phase;
        target.Z-=.88f;
        eye=target-FRotator(-8.f,angle,0).Vector()*5.16f;
        rot=(target-eye).Rotation();fov=66;
    }else if(Passage()){
        PassageLens(eye,target,fov);rot=(target-eye).Rotation();
    }else if(G.soaring(Seat)&&!Cinema()){
        eye=target-FRotator(-32,Bearing,0).Vector()*7;
        rot=FRotator(-34,Bearing,0);
    }else if(G.adventure&&G.dialogue){
        AsterConversation(eye,target,fov);rot=(target-eye).Rotation();
    }else if(G.map<3&&SurvivalBossMovie()){
        SurvivalBossLens(eye,target,fov);rot=(target-eye).Rotation();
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
    }else if(Reading()){
        eye=target-FVector(0,0,.28);
    }else DirectFollow(dt,target,eye,rot,fov);
    if(!shared)SharedClock=-1;
    if(Reading()){
        // Compose around the centre of the uncovered half. Pull back
        // for wide spells so the book can't hide one of the two summons.
        if(!LiveFirst()){
            const bool wide=InGallery()||G.spell(Spell).radius>4.f||Spell==9;
            eye=Pos({-2.35f,wide?11.6f:10.2f},wide?4.55f:3.75f);
            rot=(Pos({0,1.4f},1.19f)-eye).Rotation();
        }
        fov=LiveFirst()?92:79;
        if(InGallery()&&ChantMix>0){
            const FVector center=Pos(a.p,1.6f);
            eye=center+FVector(5.25,-1.65,1.03);
            rot=(center-eye).Rotation();fov=69;
        }else if(InGallery())FrameVault(eye,rot,fov);
        rot.Yaw-=FMath::RadiansToDegrees(FMath::Atan(.52f*FMath::Tan(FMath::DegreesToRadians(fov*.5f))));
    }
    Lens->SetActorLocationAndRotation(eye*100,rot);Lens->GetCameraComponent()->SetFieldOfView(fov);
}

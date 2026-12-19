// Stormflight's mirrored summit and drifting glacial ruins. Track-space
// positions are reconstructed from distance so retries and skips are stable.
void LoadSkyArt(){Bank(TEXT("skycourse"));}

void SkyBackdrop(){
    const bool summit=Sky.stage==FFlight::Summit||Sky.stage==FFlight::Portal;
    const bool landing=Sky.stage==FFlight::Crash||Sky.stage==FFlight::Victory;
    const bool ground=summit||landing;
    const FVector zero=FVector::ZeroVector;
    const float t=Time;
    const float travelled=ground?0.f:Sky.distance;
    Put("SKDawn",zero);
    Put("SKSol",zero);
    const float stormFront=FStormMotion::weather(Sky);
    const float weatherAngle=ReduceMotion?0.f:FMath::Sin(t*.034f)*4.4f;
    // The storm descends as the party catches Aster. Vyr eclipses the
    // sun, which follows him back through the cloud deck on the crash.
    Put("SKThunder",FVector(0,0,132*(1-stormFront)),FRotator(0,weatherAngle,0));
    Put("SKRidge",zero);
    // Pale shafts behind the peaks. Keep these outside the central track
    // corridor so they cannot be mistaken for the lightning telegraph.
    const float shafts=(1-FMath::SmoothStep(.58f,.936f,stormFront))*(ReduceMotion?.48f:1.f);
    if(!Fast&&shafts>.01f)for(int k=0;k<8;k++){
        const float phase=k*2.399f;
        const float wind=ReduceMotion?0.f:2.1f*FMath::Sin(t*.23f+phase);
        const auto high=FVector(161,-79+k*2.4+wind,40+1.2*FMath::Cos(phase));
        const auto low=FVector(112,-62-8.3*k,2-7*FMath::Cos(phase));
        for(int j=0;j<=9;j++){
            const float u=j/9.f;
            const auto at=FMath::Lerp(high,low,u);
            const FVector spread(0,((k%2)?1.94:3.64)*(1+u*2.82),0);
            const FLinearColor clear(.92f,.52f,.235f,0);
            const float gain=(.055f+.019f*FMath::Cos(phase))*FMath::Sin(PI*u);
            Plasma.Vertex(at-spread,clear);
            Plasma.Vertex(at,FLinearColor(.92f,.52f,.235f,gain*shafts));
            Plasma.Vertex(at+spread,clear);
            if(j)Plasma.Row(3);
        }
    }
    Put("SKSea",zero);
    if(ground){
        const FVector court(1.75,0,0);
        Put("SBankSKLedge",court);
        Put("SFloorSKAltar",court);
        Put("SKFiligree",court);
        Put("SKCircles",court);
        if(landing){
            Put("SBankSKBluff",FVector(12,0,0));
            Put("SKGlints",FVector(12,0,0));
        }
        for(int s:{-1,1})for(int j=0;j<4;j++){
            const FVector at(-5.3+j*4.67,s*(9.04+.72*(j%2)),0);
            const FVector scale(1,1,.77+.21*((j+1)%3));
            Put("SKPillar",at,FRotator::ZeroRotator,scale);
            Put("SKBeacon",at,FRotator::ZeroRotator,scale);
            for(int k=0;k<4;k++){
                const FVector scatter=at+FVector(1.37*FMath::Sin(j*25.+k*2.4),s*(.6+.37*k),.19);
                Put("SKDebris",scatter,FRotator(0,j*39+k*41,0),FVector(.4+k*.12));
            }
        }
    }
    // Keep the distant weather moving slowly across the sun. Close banks go
    // under the floor of the course and never enter the player hazard lanes.
    for(int j=0;j<2;j++){
        const int count=(Fast?5:9)+j;
        for(int i=0;i<count;i++){
            const float a=i*360.f/count+t*(ReduceMotion?0.f:.37f)+j*19;
            const FVector radial=FRotator(0,a,0).Vector();
            const FVector at=radial*(j?106:81)+FVector(0,0,(j?24:-23)+11*FMath::Sin(i*17.43));
            // High banks hang on the edges of the valley. Leave the flight
            // axis open so those shapes cannot be mistaken for poison.
            const float open=j?FMath::SmoothStep(.46f,.72f,float(FMath::Abs(radial.Y))):1.f;
            if(open<.01f)continue;
            const float w=open*((j?13:17)+4.5*FMath::Sin(i*3.761));
            // Lit ridges and softer bank shadows share the baked sun. Keep
            // roll and yaw modest so each bank has the same warm rim.
            Put(i%3?"SKCloud0":"SKCloud1",at,FRotator(0,13*FMath::Sin(a*.01745f+i),4*FMath::Sin(i*3.1)),FVector(w,w*1.89,w*.91));
            if(!Fast){
                const FVector tangent(-radial.Y,radial.X,0);
                // Thin wind-sheared mist between the solid cloud cores.
                for(int k=0;k<=12;k++){
                    const float x=k/6.f-1;
                    const float b=1.f-x*x;
                    const auto plume=at+tangent*(x*w*2.51)-radial*(.74*w)+
                        FVector(0,0,w*(.061*FMath::Sin(4*x+i+t*.48)-.13));
                    const FVector h(0,0,w*(.36+.13*FMath::Sin(i+4*x+t*.18)));
                    Plasma.Vertex(plume-h,FLinearColor(.096,.131,.32,0));
                    Plasma.Vertex(plume,FLinearColor(.27,.266,.407,b*.36f));
                    Plasma.Vertex(plume+h,FLinearColor(.57,.45,.262,0));
                    if(k)Plasma.Row(3);
                }
            }
        }
    }
    for(int i=0;i<(Fast?5:9);i++){
        const float phase=.025f*travelled+i*.92f;
        const float d=FMath::Fmod(i*66.f+travelled*.28f,192.f);
        const float x=(i%2?-1:1)*(14+8*FMath::Sin(i*19.3f));
        const auto pt=AirAt(x,-27+3*FMath::Sin(phase),145-d);
        const float enter=FMath::SmoothStep(0.f,31.f,d)*(1-FMath::SmoothStep(169.f,192.f,d));
        if(enter>.01f)Put("SKCloud0",pt,FRotator(0,18*FMath::Sin(i*5.7-t*.027),0),FVector(16,14,8)*enter);
    }
    // Deterministic scenery cells glide down both sides. A bridge always
    // points away from the racing line, with its collapsed half behind it.
    constexpr float spacing=63;
    const int cell=FMath::FloorToInt(travelled/spacing);
    for(int j=-1;j<=4;j++){
        const int id=cell+j;
        const float d=(id+.57f)*spacing-travelled;
        if(d<-47||d>247)continue;
        const float fade=FMath::SmoothStep(-47.f,-24.f,d)*(1-FMath::SmoothStep(146.f,247.f,d));
        if(fade<.015f)continue;
        const float s=(id&1)?-1.f:1.f;
        const float hover=ReduceMotion?0.f:.61f*FMath::Sin(.53f*t+id);
        const float y=-6+7*FMath::Sin(13.54f*id)+hover;
        const float x=s*(34+7*FMath::Sin(7.6f*id));
        const FVector isle=AirAt(x,y,d);
        const float scale=fade*(1.06f+.34f*FMath::Cos(8.29f*id));
        const FRotator yaw(0,31*id,0);
        Put("SKIsle",isle,yaw,FVector(scale));
        if(id%3!=1){
            Put("SKWatch",isle,yaw,FVector(scale));
            Put("SKLens",isle,yaw,FVector(scale));
            const FVector hub=isle+FVector(0,0,10.56*scale);
            const auto turn=Rotary(0,-48*s,t*(ReduceMotion?0:14));
            Put("SKAstrolabe",hub,turn.Rotator(),FVector(scale));
            const auto compass=turn*Rotary(-90);
            Put("SKCompass",hub-compass.RotateVector(FVector(0,0,11.05*scale)),
                compass.Rotator(),FVector(scale));
        }else{
            for(int k=0;k<6;k++){
                const auto pillar=isle+FRotator(0,60*k,0).Vector()*(3.97*scale);
                Put("SKPillar",pillar,yaw,FVector(scale));
                Put("SKBeacon",pillar,yaw,FVector(scale));
            }
        }
        Put("SKBridge",isle+FVector(0,5.72*s*scale,0),FRotator(-7,90*s,0),FVector(scale));
        const float gap=19*scale;
        Put("SKBridge",isle+FVector(0,(gap+15*scale)*s,-2.31*scale),
            FRotator(17,-90*s,-16*s),FVector(scale));
        for(int k=0;k<7;k++){
            const FVector at=isle+FVector(4*FMath::Sin(k*4.4),s*(17+k),-3.-(k%4)*1.27+hover)*scale;
            Put("SKDebris",at,FRotator(t*3+k*27,k*58,0),FVector(scale*(.52+.103*k)));
        }
        // Hanging ice cliffs slide below the track, faster than the horizon.
        const FVector foot=AirAt(-s*48,-19+hover,d+17);
        const FRotator crown(0,-s*90+id*31,0);
        Put("SBankSKCrown",foot,crown,FVector(1.85*scale));
        Put("SKIce",foot,crown,FVector(1.85*scale));
    }
    if(!ReduceFlashes){
        const float cycle=t/6.7f+Sky.distance/317.f;
        const int storm=FMath::FloorToInt(cycle);
        const float moment=FMath::Frac(cycle)*6.7f;
        if(moment>4.84f&&moment<5.06f){
            const FVector thunder(97,storm%2?-68:59,-13);
            Put(storm%2?"SKFork0":"SKFork1",thunder,FRotator(0,92,0),FVector(1.32));
        }
    }
}

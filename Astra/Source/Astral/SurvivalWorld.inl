// Authored by Astra/Art/survival.py. Everything below is presentation-only.
// Neither weather nor ambient movement advances the shared simulation RNG.
// Reuse the existing two-sided dye material for ground UVs. Seed its slots
// with a terrain fallback while decoding this bank only. Actual albedos are
// loaded on first visit to each map and kept alive by their mesh components.
uint8 SurvivalPainted=0;
void LoadSurvivalArt(){
    UMaterialInterface* saved[]={Portraits[4],Portraits[5],Portraits[6]};
    for(int i=0;i<3;i++)Portraits[i+4]=Fin[5];
    Bank(TEXT("survival"));
    if(!FParse::Param(FCommandLine::Get(),TEXT("FullMeshes")))
        Bank(TEXT("survival"),true);
    for(int i=0;i<3;i++)Portraits[i+4]=saved[i];
}
void SurvivalPaint(){
    if(SurvivalPainted&(1<<G.map))return;
    SurvivalPainted|=1<<G.map;
    const TCHAR* dyes[]={TEXT("abbey-floor.jpg"),TEXT("forest-schist.jpg"),TEXT("forest-floor.jpg")};
    const TCHAR* mesh[]={TEXT("SBankEWPaving"),TEXT("SFloorEWBasalt"),TEXT("SFloorEWGlade")};
    auto* parent=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Portrait.M_Portrait"));
    auto* dye=FImageUtils::ImportFileAsTexture2D(DataDir()/dyes[G.map]);
    if(!parent||!dye){
        UE_LOG(LogTemp,Warning,TEXT("Missing world paint for %s"),dyes[G.map]);
        return;
    }
    auto* ink=UMaterialInstanceDynamic::Create(parent,Root);
    ink->SetTextureParameterValue(TEXT("Dye"),dye);
    if(auto* normal=LoadObject<UTexture2D>(nullptr,TEXT("/Game/Rime/Sleet.Sleet")))
        ink->SetTextureParameterValue(TEXT("Grain"),normal);
    if(auto* batch=Batches.Find(FName(mesh[G.map])))batch->Component->SetMaterial(0,ink);
    if(G.map==1)if(auto* plug=Batches.Find(TEXT("SFloorEWPlug")))plug->Component->SetMaterial(0,ink);
}

float SurvivalHeight(Night::V p) const {
    if(G.map!=1)return 0;
    const float u=Night::clamp(((p-Sim::ventCenter).length()-9.f)/26.f,0.f,1.f);
    return 6.f*(1.f-u*u*(3.f-2.f*u));
}

// Reserve the full reveal orbit, rather than culling against this frame's
// lens. This keeps foreground leaves, hedges and doors out for the entire
// shot without making a tree disappear midway through the camera move.
// In simulation space the lens sweeps .65 +/- .185 radians toward +z.
bool WardenForeground(V p,float radius) const {
    if(G.map!=2||G.grovePhase!=Sim::Uprooting||!G.forestMovie())return false;
    const V q=p-Sim::RootHeart;
    const float axial=q.x*.6052f+q.z*.7961f;
    return axial>0&&axial<16.f+radius&&
        FMath::Abs(q.x*.7961f-q.z*.6052f)<2.4f+.235f*axial+radius;
}

// The tracks of a portcullis cross the slope, so each bar follows its own
// ground sample. An already open gate at first frame has no release animation.
float SealLastClosed[6][7]{};
uint8 SealHistory[6]{};
int SealGround=-1;
float SealClock=-1;
void SurvivalSeals(){
    if(SealGround!=G.map || G.age<SealClock){
        SealGround=G.map;
        for(auto& row:SealHistory)row=0;
    }
    SealClock=G.age;
    const auto& level=G.arena();
    for(int i=0;i<level.roomCount;i++){
        const auto& gate=level.seals[i];
        for(int j=0;j<gate.count;j++){
            const auto& h=gate.holes[j];
            const bool sealed=G.sealed(i,j);
            if(sealed){
                SealHistory[i]|=1<<j;
                SealLastClosed[i][j]=G.age;
            }else if(!(SealHistory[i]&(1<<j)))continue;
            const float u=Night::clamp((G.age-SealLastClosed[i][j])/.66f,0.f,1.f);
            if(u>=1.f)continue;
            if(WardenForeground({h.x,h.z},h.w*.5f))continue;
            const FRotator yaw(0,h.vertical?90:0,0);
            const int count=FMath::CeilToInt(h.w/.48f);
            for(int k=0;k<count;k++){
                const float d=((k+.5f)/count-.5f)*h.w;
                const V p{h.x+(h.vertical?0.f:d),h.z+(h.vertical?d:0.f)};
                const float down=3.56f*u*u;
                Put("EWGrille",Pos(p,-down),yaw,FVector(1,2*h.w/count,1));
            }
            const auto at=Pos({h.x,h.z},1.47f-3.56f*u*u);
            const float pulse=ReduceMotion?1.f:1.f+.025f*FMath::Sin(4*Time);
            Put("EWLock",at,yaw,FVector(1,h.w/5,1));
            Put("EWKey",at,yaw,FVector(1,pulse,pulse));
        }
    }
}

void SurvivalMirrors(){
    for(int i=0;i<4;i++){
        const auto& mirror=Sim::AbbeyPairs[i];
        const int rooms=(1<<mirror.room)|(1<<Sim::AbbeyPairs[i^1].room);
        const float yaw=Yaw(mirror.inward);
        const FVector at=Pos(mirror.center,1.79f);
        Put("EWMirror",at,FRotator(0,yaw,0));
        Put("EWGlass",at,FRotator(0,yaw,0));
        if((G.opened&rooms)!=rooms)continue;
        const float angle=(i%2?1:-1)*Time*(ReduceMotion?12:87);
        Put("EWPortal",at,FRotator(0,yaw,angle));
        Put("EWPortal",at+FVector(-mirror.inward.z,mirror.inward.x,0)*.06,
            FRotator(0,yaw,-angle*.72f),FVector(.78));
    }
}

void SurvivalVolcano(){
    // The radial mesh reaches 6 m at the summit. Its origin stays at sea
    // level even as the plug disappears and the lava well opens beneath it.
    const FVector base(-Sim::ventCenter.z,Sim::ventCenter.x,0);
    Put("SFloorEWBasalt",base);
    Put("EWLava",base);
    if(!G.craterOpen){
        Put("SFloorEWPlug",base);
        return;
    }
    const FVector top=Pos(Sim::ventCenter);
    Put("SBankEWCrater",top-FVector(0,0,1.5));
    Put("EWRim",top);
    Put("EWPool",top-FVector(0,0,1.23+.09*FMath::Sin(Time*1.3)),FRotator(0,Time*9,0));
    const bool surge=G.dragon.state==12;
    const int streams=surge?19:8;
    for(int i=0;i<streams;i++){
        const V v=Forward(i*137.51f);
        const float height=surge?8.5f+4*FMath::Sin(6*Time+i):.63f+.45f*FMath::Sin(3*Time+i);
        const float width=surge?1.7f:.68f;
        Put("EWFlare",Pos(Sim::ventCenter+v*(.21f+(i%7)*.53f),-1.26f),
            FRotator(surge?7:0,Yaw(v),0),FVector(width,width,height));
    }
    // Only simulation-owned rocks carry a marker. Its outside edge denotes
    // the collision radius and the ring conforms to the local tangent plane.
    for(const auto& rock:G.boulders){
        if(rock.flight<=0)continue;
        const float u=rock.age/rock.flight;
        const FVector at=Pos(rock.target,.1f);
        const V v=(rock.target-Sim::ventCenter).unit();
        const float pitch=FMath::RadiansToDegrees(FMath::Atan2(
            Height(rock.target+v*.5f)-Height(rock.target-v*.5f),1.f));
        const FRotator tangent(pitch,Yaw(v),0);
        if(u<1){
            Put("EWAlert",at,tangent,FVector(rock.radius));
            Put("EWAlert",at,tangent,FVector(rock.radius*(1.-.82*u)));
            const FVector where=top*(1.-u)+at*u+FVector(0,0,54.*u*(1.-u)+.41);
            const FRotator spin(u*279,u*347,0);
            Put("EWBomb0",where,spin);
            Put("EWHot",where,spin);
            Put("EWFlare",where,(top-at+FVector(0,0,54.*(2*u-1))).Rotation()-FRotator(90,0,0),FVector(.63));
        }else{
            const float t=(rock.age-rock.flight)/.55f;
            Put("EWAlert",at,tangent,FVector(rock.radius*(.5f+.6f*t)));
            Put("EWFlare",at,FRotator(0,Time*140,0),FVector(rock.radius,rock.radius,1.75*(1.-t)));
            for(int i=0;i<8;i++){
                const V d=Forward(i*45);
                Put("EWBomb1",Pos(rock.target+d*(rock.radius*t),4*t*(1-t)),FRotator(290*t,i*45,0),FVector(.34*(1.-t)));
            }
        }
    }
}

void SurvivalWorld(){
    SurvivalPaint();
    const auto& layout=Night::arenas[G.map]; // Excludes temporary blockers and galleries.
    const bool abbey=G.map==0,pyre=G.map==1,wood=G.map==2;
    const auto zero=FVector::ZeroVector;
    const float t=Time;
    const V viewer=G.party[Seat].p;
    Put(abbey?"EWVault0":pyre?"EWVault1":"EWVault2",zero);
    Put(abbey?"EWHorizon0":pyre?"EWHorizon1":"EWHorizon2",zero);
    if(!pyre){
        Put("EWStars",zero,FRotator(0,ReduceMotion?0.f:t*.15f,0));
        const FVector moon=abbey?FVector(160,-65,56):FVector(120,123,87);
        Put("EWMoon",moon,moon.Rotation()+FRotator(90,0,0),FVector(abbey?11:9));
    }
    if(abbey){
        Put("SFloorEWGrout",zero);
        for(int i=-6;i<=6;i++)for(int j=-6;j<=6;j++){
            Put("SBankEWPaving",FVector(i*4,j*4,0),FRotator(0,180*((i+j)&1),0));
        }
        for(int i=0;i<19;i++){
            V d=Forward(i*360.f/19);
            const auto at=Pos(d*(43.f+(i*17)%16),-1);
            const FRotator yaw(0,Yaw(d),0);
            const FVector scale(.98,.98,.72+.087*((i*13)%7));
            Put("EWBelfry",at,yaw,scale);
            Put("EWWindows",at,yaw,scale);
        }
        Put("EWCompass",Pos({0,7},.026f));
        const auto rose=Pos({-3.8f,-26.8f});
        Put("EWChoir",rose);
        Put("EWRose",rose);
        const auto bell=Pos({0,19.5f},1.39f);
        Put("EWYoke",bell);
        const float chime=G.opened&(1<<4)?14.f:3.f;
        Put("EWBell",bell+FVector(0,0,2.59),FRotator(chime*FMath::Sin(t*2.26f),0,0));
        SurvivalMirrors();
    }else if(pyre){
        const FVector distant(84,-29,-8.2);
        Put("EWVolcano",distant);
        Put("EWRivers",distant);
        for(int j=0;j<9;j++){
            const float a=j*2.4f;
            Put("EWFlare",distant+FVector(FMath::Sin(a)*4,FMath::Cos(a)*4,23.9),
                FRotator(FMath::Cos(a)*13,0,FMath::Sin(a)*13),FVector(1.8,1.8,3.6+2*FMath::Cos(a+Time)));
        }
        SurvivalVolcano();
    }else{
        Put("SFloorEWGlade",zero);
        const auto well=Pos({22.15f,6.9f});
        Put("EWSpring",well);Put("EWTide",well);Put("EWStream",well);
        for(int i=0;i<3;i++){
            const float u=FMath::Frac(t*.59f+float(i)/3);
            Put("EWRipple",well+FVector(.092,.24,.061),FRotator::ZeroRotator,
                FVector(u*1.57+.069,u*1.156+.08,1.-u*.93));
        }
        for(int i=-7;i<=7;i++)for(int j=-7;j<=7;j++){
            const V d{i*3.23f,j*3.23f};
            if((viewer-d).length()>(Fast?10.f:19.f))continue;
            Put("EWGrass",Pos(d),FRotator(0,i*43+j*71,0));
        }
    }
    if(!pyre)Put("EWCompass",Pos(G.dragon.lair,.026f),FRotator::ZeroRotator,FVector(1.23));

    // The wall span is measured in the simulation plane, including the
    // irregular junctions around the summit. Segmenting lets it follow slopes.
    auto wall=[&](V center,bool alongZ,float length,bool edge){
        const int n=FMath::CeilToInt(length/2);
        const float span=length/n;
        const FRotator yaw(0,alongZ?90:0,0);
        const V step=alongZ?V{0,1}:V{1,0};
        for(int j=0;j<n;j++){
            const V p=center+step*((j+.5f)*span-length*.5f);
            if(wood&&WardenForeground(p,1.4f))continue;
            const auto pt=Pos(p);
            const bool tall=edge && (j%5==1||j%6==2);
            const int style=FMath::Abs(FMath::RoundToInt(p.x*3+p.z*17)+j)%3;
            const char* thorns[]={"EWBriar0","EWBriar1","EWBriar2"};
            const char* barrier=abbey?"SBankEWArcade":
                pyre?(style?"SBankEWDyke":"SBankEWButte"):thorns[style];
            const FVector size(edge&&pyre?.78:1,span*.5,tall&&!abbey?1.13:1.);
            const bool far=(viewer-p).length()>(Fast?13.f:23.f);
            Put(wood&&far?"EWBriarFar":barrier,pt,yaw,size);
            if(pyre&&style==0)Put("EWFissures",pt,yaw,size);
            if(abbey&&(j==0||j%3==2)){
                Put("SBankEWPier",pt,yaw,FVector(.89,.71,tall?5.81:3.63));
                const auto lamp=pt+FVector(0,0,tall?5.78:3.59);
                Put("EWBrazier",lamp,yaw,FVector(.53));
                Put("EWFlare",lamp+FVector(0,0,.79),yaw,FVector(.31,.31,.28+.057*FMath::Sin(7*t+j)));
            }
            if(!edge)continue;
            const V beyond=p+(alongZ?V{p.x>0?4.f:-4.f,0}:V{0,p.z>0?4.f:-4.f});
            if(wood&&j%2==0){
                Put((viewer-beyond).length()>(Fast?13.f:23.f)?"EWYewFar":j%4?"EWYew1":"EWYew0",Pos(beyond),FRotator(0,113*j,0),FVector(1.36+.225*(j%5)));
            }else if(pyre&&j%2==0){
                Put("SBankEWSpire1",Pos(beyond),yaw,FVector(5,5,5.4+3.2*FMath::Sin(3.71*j)));
            }
        }
    };
    const float edge=G.mapLimit()+.5f;
    for(float side:{-edge,edge}){
        wall({side,0},true,edge*2,true);
        wall({0,side},false,edge*2,true);
    }
    for(int i=0;i<layout.count;i++){
        const auto& b=layout.walls[i];
        const V p{b.x,b.z};
        if(b.d<1.f||b.w<1.f){
            wall(p,b.w<b.d,FMath::Max(b.w,b.d),false);
            continue;
        }
        const FVector s(b.d,b.w,b.h);
        const auto at=Pos(p);
        if(abbey){
            Put(b.h>3?"SBankEWPier":"SBankEWSarc",at,FRotator::ZeroRotator,s);
            if(b.h<3){
                for(int j=-1;j<=1;j++){
                    const auto wick=at+FVector(.19*j,.37*j,b.h+.03);
                    Put("EWCandle",wick,FRotator::ZeroRotator,FVector(1,1,1+.2*FMath::Sin(j+4*t)));
                }
            }
        }else if(pyre){
            Put(i&1?"SBankEWSpire0":"SBankEWSpire1",at,FRotator::ZeroRotator,s);
            Put("EWEmbers",at,FRotator::ZeroRotator,s);
            if(p.x>12||(p.x<-12&&p.z>-2)){
                Put(p.x>12?"EWWitch":"EWAmber",at+FVector(0,0,b.h*.82),
                    FRotator(0,i*113,0),FVector(1.2,1.2,1.55));
            }
        }else if(b.h<3){
            Put("EWStump",at,FRotator::ZeroRotator,s);
        }else{
            const FVector size(b.d/3,b.w/3,b.h/6);
            const bool ash=(p-Sim::RootHeart).length()<7.f;
            if(WardenForeground(p,(ash?.6f:1.6f)*FMath::Max(b.d,b.w)))continue;
            Put(ash?"EWSplitAsh":i&1?"EWYew1":"EWYew0",at,FRotator(0,(i%4)*90,0),size);
            if(!Fast&&(viewer-p).length()<19)Put("EWFerns",at,FRotator(0,(i%4)*90,0),size);
            Put("EWSpores",at,FRotator(0,(i%4)*90,0),size);
        }
    }
    SurvivalSeals();
    for(int i=0;i<G.entryCount();i++){
        const auto site=G.entry(i);
        if(site.portal)continue;
        const FRotator yaw(0,Yaw(site.inward),0);
        Put("SMouth",Pos(site.sill),yaw);
        if(G.entryActive(i))Put("SWell",Pos(site.sill,.03f),yaw);
    }
    if(!abbey){
        const int count=Fast?44:124;
        for(int i=0;i<count;i++){
            const auto d=Forward(i*137.51f);
            const float cycle=FMath::Frac(i*.618f+t*.124f);
            const float r=.86f+FMath::Frac(i*.4142f)*G.mapLimit()*1.17f;
            const auto q=d*r+Forward(i*23.f+t*27)*.4f;
            const float size=(pyre?.61f:.39f)*FMath::Sin(PI*cycle);
            Put(pyre?"EWAsh":"EWWisp",Pos(q,.23f+cycle*(pyre?6.f:2.7f)),FRotator::ZeroRotator,FVector(size));
        }
    }
}

// Sculptures share the existing simulation event, hand socket and time. Distances
// here are centimetres, including the authored radius and target hit position.
// The generated bank uses +X as the nose and +Z as the crown of a sculpture.
bool DrawSorcery(const Sim& world,const FSchoolCast& c,const FVector& base,const FVector& hit,float size,bool flying){
    const float t=c.Time,p=c.Life>0?t/c.Life:0,r=c.Radius;
    // A timed parry replaces the defense spell presentation, never its effects.
    if(c.Slot==1&&c.Seat>=0&&c.Seat<world.localPlayers&&Host->ShowingAegis(c.Seat))return true;
    const int spellIndex=c.Hero*10+c.Slot;
    const FVector f=c.Forward,y=Up^f,origin=c.Aim,mid=base+Up*91;
    const bool fp=bFirstPerson&&c.Seat==Host->Seat;
    const float light=Host->ReduceFlashes?.32f:.58f;
    const bool simple=Host->Fast||SchoolCasts.Num()>6;
    auto radial=[&](float a){return f*FMath::Cos(a)+y*FMath::Sin(a);};
    auto phase=[&](float v){return v-FMath::FloorToFloat(v);};
    auto place=[&](const char* mesh,FVector at,FVector ahead,FVector scale,float roll=0.f,const char* inlay=nullptr){
        if(bFirstPerson){
            const float nearEye=Ease((float((at-ViewOrigin).Size())-38)/72);
            if(nearEye<.02f)return;
            scale*=nearEye;
        }
        if(scale.GetAbsMax()*size<.001)return;
        FRotator rot=ahead.Rotation();
        rot.Roll+=roll;
        Host->Put(mesh,at*.01,rot,scale*size);
        if(inlay)Host->Put(inlay,at*.01,rot,scale*size);
    };
    auto piece=[&](const char* mesh,FVector at,FVector ahead,float width,float roll=0.f){
        place(mesh,at,ahead,FVector(width),roll);
    };
    auto vineSegment=[&](FVector start,FVector axis,float girth){
        if(axis.SizeSquared()>.01)
            Host->Put("FXVine",start*.01,FRotationMatrix::MakeFromZ(axis).Rotator(),FVector(girth,girth,axis.Size()*.0061)*size);
    };
    auto mask=[&](FVector at,FVector ahead,float width,float roll=0.f){
        place("FXMask",at,ahead,FVector(width),roll,"FXOmen");
    };
    // Tapered sheets with independently animated edge and core. One procedural
    // section per frame for every school together, including charged shots.
    const FLinearColor dyes[]={{.10,.68,1},{1,.19,.022},{.16,.95,.41},{.45,.13,1}};
    const FLinearColor glow=dyes[c.Hero];
    auto ribbon=[&](int count,float power,auto path){
        if(simple)count=FMath::Max(6,count*2/3);
        if(size<.01f)return;
        for(int i=0;i<=count;++i){
            const float v=float(i)/count;
            FVector a,b;path(v,a,b);
            const float fade=Ease(7*v)*Ease(5-5*v)*light*power*size;
            for(int k=0;k<4;k++){
                const float v2=k==0?0.f:k==1?.26f:k==2?.52f:1.f;
                const FVector q=FMath::Lerp(a,b,v2);
                FLinearColor col=FMath::Lerp(glow,FLinearColor::White,k==2?.52f:.05f);
                col.A=(k==0||k==3?0.f:fade*(k==2?.91f:.39f))*(bFirstPerson?Ease((float((q-ViewOrigin).Size())-42)*.01f):1.f);
                Host->Plasma.Vertex(q*.01,col);
            }
            if(i)Host->Plasma.Row(4);
        }
    };
    auto spiral=[&](FVector pos,float radius,float height,float sweep,float offset,float width,float depth){
        ribbon(42,.87f,[&](float v,FVector& a,FVector& b){
            const FVector d=radial(offset+sweep*v);
            const float h=height*v+6*FMath::Sin(17*v+t*3);
            a=pos+Up*h+d*(radius*(.15+.85*v)-width*.5);
            b=a+d*width+Up*depth;
        });
    };
    auto helix=[&](FVector a,FVector b,float w0,float w1,float angle,float twist,float width){
        FVector tangent=(b-a).GetSafeNormal(),s,u;
        if(tangent.IsNearlyZero())return;
        tangent.FindBestAxisVectors(s,u);
        ribbon(34,.86f,[&](float v,FVector& lo,FVector& hi){
            const float q=angle+v*twist;
            const FVector d=s*FMath::Sin(q)+u*FMath::Cos(q);
            lo=FMath::Lerp(a,b,v)+d*FMath::Lerp(w0,w1,v);
            hi=lo+d*width;
        });
    };
    // A true hemispherical veil with a whisper-thin equator. The interior
    // stays clear where the wielder needs to track a target.
    auto veil=[&](float radius){
        const int rings=simple?10:18,steps=simple?24:44;
        for(int i=0;i<=rings;i++){
            const float u=float(i)/rings,latitude=PI*(u-.5f);
            const float height=FMath::Sin(latitude),rim=FMath::Cos(latitude);
            for(int j=0;j<=steps;j++){
                const float theta=j*2*PI/steps;
                const float w=.5f+.5f*FMath::Cos(9*theta+t*3+u*17);
                const FVector d=radial(theta);
                FLinearColor shade=glow;
                shade.A=size*light*(.075f+.44f*w*w*w*w+.31f*height*height)*(fp?.29f:1.f);
                Host->Plasma.Vertex((mid+(d*rim+Up*height)*radius)*.01,shade);
            }
            if(i)Host->Plasma.Row(steps+1);
        }
    };
    auto pool=[&](bool ice){
        const int rings=simple?12:24,steps=simple?44:84;
        const float level=Host->ReduceMotion?.36f:1.f;
        for(int i=0;i<=rings;i++){
            const float u=float(i)/rings;
            const float crest=Ease((u-.13f)*8)*Ease((1-u)*5);
            const float bias=3.84f*FMath::Loge(.11f+u)-t*1.86f*level;
            for(int j=0;j<=steps;j++){
                const float a=j*2*PI/steps;
                const float q=.5f+.5f*FMath::Sin((a+bias)*5+FMath::Sin(13*a-2*t));
                const float lip=crest*q*q*q;
                const FVector at=origin+radial(a)*(r*u)+Up*(8+crest*11+lip*19);
                FLinearColor tone=ice?FLinearColor(.004,.119,.32):FLinearColor(.055,.017,.094);
                tone=FMath::Lerp(FLinearColor(0,0,.007),tone,crest*.73f+lip*.21f);
                tone=FMath::Lerp(tone,glow,lip*.46f);
                tone.A=size*Ease((1-u)*7)*.96f;
                Host->Plasma.Vertex(at*.01,tone);
            }
            if(i)Host->Plasma.Row(steps+1);
        }
    };
    auto onVictim=[&](auto draw){
        if(!c.Count)draw(origin,0);
        for(int i=0;i<c.Count;i++){
            const auto& e=world.dead[c.Victims[i]];
            if(e.hp>0&&(e.stun>0||e.hex>0))draw(Position(e.p,.09f),i);
        }
    };
    if(c.bSeed){
        const FVector seed=FMath::Lerp(c.Hand,hit,p)+Up*(101*p*(1-p));
        piece("FXFrond",seed,-f,.33f,t*900);
        helix(c.Hand,seed,2,15,t*15,8,12);
        return false;
    }
    switch(spellIndex){
    case 1: // Glass Halo. A water veil between two opposing compass roses.
        veil(128);
        for(int j=0;j<12;j++){
            const FVector d=radial(t*.44f+j*PI/6);
            if(!fp)piece("FXCompass",mid+d*127,Up^d,.197f,90);
            const FVector spot=mid+d*(fp?104:85)+Up*(fp?-44:97);
            piece("FXCompass",spot,Up^d,.163f,61);
        }
        piece("FXCompass",base+Up*7,radial(t),1.27f);
        piece("FXCompass",base+Up*229,radial(-t),.56f);
        for(int i=0;i<3;i++)ribbon(30,.27f,[&](float v,FVector& a,FVector& b){
            const float lat=PI*(.1f+.70f*v);
            const FVector d=radial(i*(2*PI/3)+t*1.7f+4*v);
            a=mid+d*(123*FMath::Sin(lat))+Up*(126*FMath::Cos(lat));b=a+Up*54+d*9;
        });
        if(fp)return true;
        break;
    case 2:
        onVictim([&](FVector foot,int n){
            piece("FXCompass",foot,radial(-t+n),.89f);
            for(int j=0;j<3;j++){
                FVector d=radial(j*(2*PI/3)+n);
                place("FXGlacier",foot+d*47,d,{.81,.81,1.69*Ease(t*4-j*.18f)});
            }
        });return true;
    case 3:case 37:
        for(int i=0;i<c.Count;i++){
            const float portion=Ease((t-i*(c.Hero?.155f:.115f))*9);
            if(portion<.01f)continue;
            FVector a=i?c.Nodes[i-1]:c.Hand,b=FMath::Lerp(a,i?c.Nodes[i]:hit,portion);
            helix(a,b,0,12,t*11,10,17);
            Host->Ray(a*.01,b*.01,c.Hero?3:6,size*.92f);
            if(c.Hero)mask(b+Up*(73+18*FMath::Sin(t*6+i)),-f,.61f*portion);
            else piece("FXCompass",b,radial(t+i),.61f*portion,90);
        }
        return true;
    case 4:
        piece("FXCompass",origin+Up*441,radial(t*.6f),r*.008f);
        for(int i=0;i<4;i++)spiral(origin+Up*80,r*.82f,350,3,t*.51f+i*PI*.5f,18,100);
        break;
    case 5:case 15:{
        const float impact=world.spell(c.Slot,c.Seat).duration;
        const float fall=FMath::Min(t/impact,1.f);
        if(fall<1){
            const float closing=(1-fall)*r;
            Host->Band((origin+Up*7)*.01,(closing+82)*.01,c.Hero?1:6,FRotator::ZeroRotator,size);
            for(int j=0;j<8;j++){
                const FVector d=radial(j*PI/4+t*.63f);
                const FVector mark=origin+d*(closing*.58f+92);
                piece(c.Hero?"FXTorch":"FXGlacier",mark,d,.56f+.33f*fall);
            }
        }
        const FVector at=origin+Up*(66+749*(1-fall*fall));
        const float fade=1-Ease((t-impact)*2.55f);
        if(c.Hero){
            piece("FXHammer",at,f,1.34f*fade);
            Host->Ray(at*.01,(at+Up*249)*.01,5,fade*6*size);
        }else{
            piece("FXCompass",at,f,1.98f*fade,90);
            piece("FXGlacier",at+Up*100,-f,2.04f*fade,180);
        }
        if(fall<1){
            for(int j=0;j<3;j++)helix(at,at+Up*480,37,107,t*9+j*(2*PI/3),4,72);
            return true;
        }
        const float u=Ease((t-impact)*1.8f);
        for(int i=0;i<12;i++){
            FVector d=radial(i*PI/6);
            piece(c.Hero?"FXTorch":"FXGlacier",origin+d*(r*u*.79f),d,.2f+.76f*FMath::Sin(u*PI));
        }
        break;
    }
    case 34:{
        // The ferryman bends over a silver pole. The hull follows the
        // clipped lane. The bow lights leave two narrow streams behind it.
        const float reach=FMath::Min(float((hit-base).Size2D()),Host->Reading()?911.f:2999.f);
        const float advance=FMath::Min(reach,(fp?312:173)+p*p*reach);
        const FVector keel=base+f*advance+Up*(6+8*FMath::Sin(t*9));
        const FVector bow=radial(.58f+.24f*FMath::Sin(5*t));
        const float model=(fp?.72f:1.06f)*Ease(t*7);
        const FVector pilot=keel+Up*(129*model);
        place("FXFerry",keel,bow,FVector(model),6*FMath::Sin(t*9),"FXLantern");
        mask(pilot+Up*(55*model),-f,.56f*model);
        place("LSpirit",pilot,f,FVector(.45,.31,.73)*model);
        const FVector grip=pilot+y*(61*model);
        piece("FXTalon",pilot+y*(28*model),y,.35f*model);
        Host->Ray((grip-Up*(142*model)+f*(67*FMath::Cos(p*2*PI)))*.01,(grip+Up*(109*model)-f*(51*FMath::Cos(p*2*PI)))*.01,3,1.9f*size);
        for(int j:{-1,1})ribbon(25,.82f,[&](float v,FVector& a,FVector& b){
            a=keel-f*(advance*v)+y*(j*(51+46*v+12*FMath::Sin(14*v+t*8)));
            b=a+y*(j*45)+Up*25;
        });
        return true;
    }
    case 6:
        for(int i=0;i<3;i++)helix(c.Hand,hit,4,65,i*(2*PI/3)+t*9,14,39);
        for(int j=0;j<5;j++){
            const float v=phase(j*.2f+t*1.27f);
            const FVector at=FMath::Lerp(c.Hand,hit,v);
            place("FXGlacier",at,-Up,{.61,.61,1.31},0);
        }
        break;
    case 7:
        if(fp){
            for(int j:{-1,1}){
                const FVector at=mid+f*253+y*(39*j)+Up*36;
                place("FXAurora",at,f,{.49,.46*j,.56},j*21*FMath::Sin(t*4));
            }
            return true;
        }
        for(int j:{-1,1})place("FXAurora",mid+y*(j*32)+Up*39,f,{1.4,1.4*j,1.4},j*26*FMath::Sin(t*4));
        piece("FXCompass",base+Up*13,radial(-t),1.32f);
        return true;
    case 8:
        // An actual rotating funnel. Vanes crest at the outer lip, with a
        // hollow dark centre where the affected actors drop below the floor.
        pool(true);
        for(int j=0;j<5;j++)spiral(origin+Up*11,r,38+9*FMath::Cos(3*t+j),5.5f,t*2.2f+j*1.257f,r*.089f,11);
        for(int j=0;j<10;j++){
            const FVector d=radial(t*2.7f+j*.6283f);
            piece("FXGlacier",origin+d*(r*.85f)+Up*48,Up^d,.42f,-71);
        }
        return true;
    case 9:{
        const float opening=Ease((t-.12f)*5);
        // Come up beside the quarry. The rider sees a profile, open teeth and
        // brow rather than the nape. Preserve a line of sight to the victim.
        const float stature=fp?.62f:1.18f;
        const float pulse=.5f+.5f*FMath::Sin(p*10*PI);
        const FVector skull=base+f*(fp?432:354)+y*(fp?93:222)+Up*((fp?182:254)+13*FMath::Sin(t*3));
        const FVector nose=(hit-skull).GetSafeNormal();
        const float hinge=opening*(19+14*pulse);
        const FRotator look=nose.Rotation();
        place("FXWyrm",skull,nose,FVector(stature),0,"FXCryolight");
        piece("FXJaw",skull,FRotator(look.Pitch-hinge,look.Yaw,0).Vector(),stature);
        const FVector muzzle=skull+(nose*102-Up*(18+opening*25))*stature;
        for(int j=0;j<7;j++)ribbon(30,.72f,[&](float v,FVector& a,FVector& b){
            const float q=j*.785398f+v*5-t*3;
            const FVector d=y*FMath::Cos(q)+f*FMath::Sin(q);
            a=skull+(y*(94*FMath::Sin(v*2.27f))+d*(31+29*v))*stature-Up*(212*v*v+47*v);
            b=a+d*47*stature+Up*26;
        });
        if(opening>.01f)for(int j=0;j<6;j++){
            const FVector end=FMath::Lerp(muzzle,hit,opening);
            helix(muzzle,end,4,j*11,t*9+j*1.047f,4,11+22*pulse);
            const float u=phase(1.79f*t+j*.38f);
            const FVector spray=FMath::Lerp(muzzle,end,u)+Up*(12*u*FMath::Sin(18*u+j));
            Host->Put("LD6",spray*.01,FRotationMatrix::MakeFromZ(nose).Rotator(),FVector(.06,.06,.24)*size);
        }
        return true;
    }
    case 11:case 16:case 27:
        for(int j=0;j<5;j++)spiral(base+Up*4,r*Ease(p*2),c.Slot==6?211:94,3.4f,t*4+j*1.2566f,52,67);
        for(int j=0;j<14;j++){
            const float v=Ease(p*1.5f-.013f*j);
            const FVector d=radial(j*2.4f+v*(c.Hero==2?1.89f:.51f));
            const FVector at=base+d*(r*v)+Up*(32+FMath::Sin(v*PI)*(c.Slot==6?259:55));
            if(c.Hero==2)piece("FXFrond",at,Up^d,.97f,j*39+t*228);
            else if(c.Slot==6)piece("FXBasalt",at,d,1.08f,t*221+j*58);
            else piece("FXTorch",at,d,1.13f,30*FMath::Sin(j+t*8));
        }
        break;
    case 12:{
        const FVector end=mid+f*r;
        for(int j=0;j<8;j++)helix(c.Hand,end,3,28+j*16,t*13+j*.7854f,9-j*.36f,65);
        for(int j=0;j<16;j++){
            const float v=phase(t*1.64f+j*.0625f),q=14*v+t*11;
            const FVector at=FMath::Lerp(c.Hand,end,v)+(Up*FMath::Cos(q)+y*FMath::Sin(q))*v*99;
            piece("FXBasalt",at,f,v*1.24f,q*57);
        }
        break;
    }
    case 13:
        for(int j=0;j<30;j++){
            const int row=j%3;
            const float a=t*.64f+(j/3)*.628319f+row*.24f;
            const FVector d=radial(a);
            const float front=Ease((float(d|f)+1)*.5f);
            const float w=fp?.66f:.54f+.47f*front;
            const float h=(fp?.32f:.32f+.76f*front);
            const FVector at=base+d*123+Up*(29+row*64+9*FMath::Sin(t*3+a)+(fp?(row==2?42:row==1?17:0):0));
            place("FXScute",at,d,{1,w,h});
            piece("LCinder",at-d*11,Up,.096f);
            if(row==1)Host->Ray((at-y*5+Up*4)*.01,(at-y*5+Up*11)*.01,1,.52f*size);
        }
        Host->Band((base+Up*(fp?65:142))*.01,1.23,5,FRotator::ZeroRotator,.49f*size);
        spiral(base+Up*3,145,71,10,t*6,18,32);
        return true;
    case 14:{
        const FVector bell=mid+(fp?f*339+Up*113:Up*217);
        const float swing=FMath::Sin(t*10);
        piece("FXBell",bell,f,fp?.81f:1.41f,29*swing);
        const FVector clapper=bell-Up*(fp?56:92)+y*(swing*(fp?31:51));
        Host->Ray(bell*.01,clapper*.01,5,1.91f*size);
        piece("FXBasalt",clapper,f,fp?.31f:.53f);
        spiral(base,r*Ease(p*1.37f),40,14,-t*4,59,35);
        for(int i=0;i<3;i++)Host->Band((base+Up*(27+29*i))*.01,r*.01f*phase(i*.33f+t*1.32f),i?1:5,FRotator::ZeroRotator,.93f*size);
        return true;
    }
    case 17:case 26:case 33:
        onVictim([&](FVector foot,int j){
            const FVector at=foot+Up*(207+9*FMath::Sin(t*5+j));
            if(c.Hero==1)piece("FXTorch",at,radial(t*4+j),.83f);
            if(c.Hero==2)piece("FXLotus",at,radial(t+j),.72f);
            if(c.Hero==3){
                piece("FXObol",at,radial(t*3+j),fp?.69f:1.01f);
                for(int link=0;link<6;link++){
                    const FVector q=at-Up*(42+13*link);
                    Host->Band(q*.01,.093f,5,FRotator(90,t*27+link*90,0),.25f*size);
                }
            }
            helix(foot,at,52,37,t*4+j,10,23);
        });
        return true;
    case 18:
        for(int j=0;j<5;j++)spiral(origin+Up*8,r,19,5,t*2+j*1.257f,r*.41f,25);
        for(int j=0;j<16;j++){
            const FVector d=radial(j*2.4f);
            piece("FXTorch",origin+d*(r*FMath::Sqrt((j+1)/16.f)),d,.81f+.37f*FMath::Sin(j+7*t));
        }
        break;
    case 19:{
        const float flight=fp?Ease(p*p):Ease(p);
        const FVector bird=FMath::Lerp(hit,c.Hand,flight)+Up*((fp?53:163)*FMath::Sin(p*PI));
        const float amplitude=fp?FMath::Min(.91f,float((bird-ViewOrigin).Size())*.00138f):1.23f*(1-Ease((p-.71f)*3.43f));
        piece("FXPhoenix",bird,-f,amplitude);
        for(int j:{-1,1}){
            place("FXPinion",bird,-f,FVector(1,j,1)*amplitude,j*39*FMath::Sin(t*9));
            helix(bird,bird+f*318,23*amplitude,80*amplitude,t*8+j*1.57f,4,45*amplitude);
        }
        return true;
    }
    case 21:case 23:case 25:
        for(int i=0;i<6;++i){
            const FVector d=radial(i*PI/3+(c.Slot==5?t:0)+(fp?.52f:0));
            const FVector foot=base+d*(c.Slot==3?r*.76f:fp?192:126);
            if(c.Slot==3){
                place("FXArbor",foot,d,{1.55,1.55,1.93*Ease(2*t-.12f*i)});
                piece("FXLotus",foot+Up*226,d,.74f*Ease(t-.27f));
                const float growing=Ease(1.68f*t-.08f*i);
                FVector prev=foot+Up*(129*growing);
                for(int j=1;j<=5;j++){
                    const float v=.2f*j;
                    const FVector limb=foot+Up*((129+121*v+17*FMath::Sin(4*v+i))*growing)
                                        +(y*float(d|f)-f*float(d|y))*(v*203)-d*(v*117);
                    vineSegment(prev,limb-prev,.32f-.15f*v);
                    prev=limb;
                    piece("FXFrond",limb,d,.67f*growing,19*FMath::Sin(t*2+i+j));
                    const FVector fruit=limb-Up*(24+13*FMath::Sin(j*4.f+i))+d*(4*FMath::Sin(t*4+j));
                    Host->Ray(limb*.01,fruit*.01,5,.21f*size*growing);
                    place("LD5",fruit,d,FVector(.081,.091,.171)*growing);
                }
                for(int j=0;j<5;j++){
                    const float u=phase(t*.46f+j*.2f+i*.42f);
                    const FVector w=radial(j*1.257f+t+u*4);
                    piece("FXFrond",foot+w*(61+72*u)+Up*(211-202*u),w,.37f,33*FMath::Sin(t*3+i+j));
                }
                helix(foot,foot+Up*267,58,14,t*3,8,27);
            }else if(c.Slot==1){
                piece("FXLotus",foot+Up*(fp?92+21*FMath::Sin(t*3+i):79+42*FMath::Sin(t*3+i)),d,fp?.58f:.88f);
                spiral(base,138,116,3,t+i*PI/3,23,52);
            }else{
                const float v=phase(t+i*.241f);
                piece("FXFrond",foot+Up*(209*v),d,.64f,76*v);
                helix(foot,foot+Up*203,26,52,t*6,8,16);
            }
        }
        Host->Band(base*.01,c.Slot==3?r*.01f:1.43f,2,FRotator::ZeroRotator,size);
        return true;
    case 22:
        onVictim([&](FVector foot,int j){
            vineSegment(foot,Up*188,1.14f);
            for(int i=0;i<3;i++)helix(foot,foot+Up*169,81,39,i*(2*PI/3)+j-t*.87f,8,28);
        });
        break;
    case 24:
        piece("FXLotus",FMath::Lerp(c.Hand,hit,Ease(p*9)),radial(p*7),1.3f*(1-Ease((p-.18f)*4)));
        for(int i=0;i<9;i++){
            const FVector d=radial(i*2.4f);
            const float q=Ease((p-.11f)*1.21f);
            const FVector bud=hit+d*(r*q)+Up*(133*FMath::Sin(PI*q)-102*q);
            piece("FXFrond",bud,d,.71f,t*183+i*41);
            if(q>.68f)piece("FXLotus",bud,d,.46f*Ease((q-.68f)*4));
        }
        break;
    case 28:{
        const float growth=Ease(t/.61f),blast=1-Ease((t-c.LastPod)/.16f);
        const float rest=Ease((t-c.LastPod-.27f)*1.74f)*growth;
        const FVector dir=radial(rest*.45f*FMath::Sin(t*1.31f));
        const FVector turret=origin+Up*((flying?0:51+110*growth)+5*rest*FMath::Sin(t*2.8f));
        if(!flying){
            vineSegment(origin,Up*(51+113*growth),1.33f);
            for(int i=0;i<7;i++){
                const FVector d=radial(i*.8976f);
                piece("FXFrond",origin+Up*9,d,1.24f);
                piece("FXFrond",turret-Up*34,(d+Up*.24f),.84f,i*37);
            }
        }else for(int j:{-1,1})place("FXAurora",turret,dir,{.56,j*.56,.66},j*36*FMath::Sin(t*12));
        place("FXSpitter",turret-dir*(11+12*blast),dir,FVector(1.04),13*FMath::Sin(t*1.7f)+blast*58,"FXPollen");
        if(blast>0){
            piece("FXLotus",turret+dir*115,dir,.63f*blast);
            helix(turret+dir*81,turret+dir*(125+blast*91),13,41,t*8,7,23);
        }
        return true;
    }
    case 29:
        for(int i=0;i<7;i++){
            auto vine=[&](float v){
                const FVector d=radial(i*.8976f+v*.86f+.32f*FMath::Sin(t*7+v*5));
                return origin+d*(r*v*(.73f+.27f*FMath::Cos(t*7+i)))+Up*(48+39*FMath::Sin(t*6+v*5)+v*85);
            };
            FVector root=origin;
            for(int j=1;j<=5;j++){
                const FVector joint=vine(j*.2f);
                const FVector tangent=joint-root;
                const float girth=1.26f-.15f*j;
                // Orient local +Z along the current bent stem.
                vineSegment(root,tangent,girth);
                piece("FXFrond",joint,tangent+Up*73,.65f+girth*.21f,j*71);
                root=joint;
            }
            piece("FXLotus",root,radial(t*4+i),.56f);
            ribbon(28,.68f,[&](float v,FVector& a,FVector& b){
                a=vine(v);b=a+Up*(57-30*v);
            });
        }
        return true;
    case 31:case 39:{
        const float arc=c.Slot==9?1.88f:1.22f;
        const float angle=(Ease(p*1.28f)-.5f)*arc;
        const FVector d=radial(angle);
        if(c.Slot==9){
            const FVector hand=mid+d*(fp?368:113)-Up*(fp?32:0);
            const float w=FMath::Max(3.f,(r-(fp?368:113))*.01f);
            const FVector diagonal=(d+Up*(.12+.11*FMath::Sin(p*PI))).GetSafeNormal();
            place("FXEdge",hand,diagonal,{w,w*.84,w*.56},-28);
            for(int j=0;j<4;j++){
                const float v=.18f+j*.145f;
                const FVector wrist=hand+diagonal*(w*v*100);
                piece("FXTalon",wrist+y*(j%2?-95:95)+Up*32,(j%2?y:-y)-Up*.28f,fp?1.08f:1.47f);
                mask(wrist+y*(j%2?-134:134)+Up*(96-j*9),-f,fp?.57f:.79f);
            }
        }else{
            for(int j=0;j<3;j++){
                const FVector rake=d+Up*(.23f-.19f*j);
                const float length=fp?r*.0028f:r*.0041f;
                place("FXTalon",mid+d*(r*(fp?.69f:.54f))+Up*(53-34*j),rake,{length,1.21,1.21},47);
            }
        }
        for(int i=0;i<5;i++)ribbon(25,.57f,[&](float v,FVector& a,FVector& b){
            const FVector ray=radial(angle-arc*.76f*v);
            a=mid+ray*(r*(.92f-.038f*i))+Up*(36-i*18);
            b=a+ray*(r*.12f)+Up*23;
        });
        return true;
    }
    case 32:
        pool(false);
        for(int j=0;j<4;j++)spiral(origin,r,45,6,t*3.3f+j*PI*.5f,r*.08f,21);
        for(int j=0;j<7;j++){
            const FVector d=radial(t*1.3f+j*.8976f);
            const FVector at=origin+d*(r*.73f)+Up*(64+47*FMath::Sin(j+t*4));
            piece("FXTalon",at,-d,.95f,t*133+j*31);
        }
        return true;
    case 35:
        onVictim([&](FVector foot,int j){
            piece("FXMute",foot+Up*212,-f,fp?.57f:.83f,21*FMath::Sin(t*5+j));
            for(int i=0;i<3;i++)helix(foot,foot+Up*161,39,59,t*1.84f+i*(2*PI/3)+j,5,31);
        });
        break;
    case 36:
        veil(131);
        piece("FXLuna",mid+Up*136,-f,1.83f,17*FMath::Sin(t*2));
        for(int j=0;j<6;j++){
            const FVector d=radial(j*PI/3+t*1.7f);
            const FVector at=mid+d*117+Up*(28*FMath::Sin(t*3+j));
            piece("FXLuna",at,-d,fp?.39f:.76f,j*60+t*38);
            helix(at-Up*62,at+Up*62,18,42,t*7,6,18);
        }
        return true;
    case 38:
        for(int k:{-1,1}){
            const float shrink=fp?.54f:.94f;
            const FVector d=radial(PI*.5f+FMath::Sin(t*1.5f)*.33f)*k,across=Up^d;
            const FVector chest=origin+d*(r*(fp?.159f:.333f))+Up*((fp?123:157)+17*FMath::Sin(t*4+k));
            const FVector face=(-d-f*.87).GetSafeNormal();
            mask(chest+Up*(99*shrink),face,1.29f*shrink,7*FMath::Sin(t*3+k));
            place("LSpirit",chest,face,FVector(.67,.65,1.26)*shrink);
            for(int side:{-1,1}){
                const float grasp=Ease(phase(t*1.7f+k*.31f+side*.23f));
                const FVector elbow=chest+(across*(side*111)+Up*44)*shrink;
                const FVector claw=(-d*(89+grasp*91)-Up*83)*shrink;
                piece("FXTalon",elbow+claw*.47,claw,(1.24f+grasp*.44f)*shrink,side*(35+grasp*97));
                helix(chest,elbow,36,21,t*7,8,25);
                helix(chest,origin+d*68,53,17,t*2+side*PI*.5f,5,61);
            }
        }
        return true;
    }
    return false;
}

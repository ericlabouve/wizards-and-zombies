// Ground combat is a single television view. Give both seats an equally
// sized strip, and put a reaction lane above the affected player's strip.
template<class B,class S,class M>
void SharedHud(UCanvas* canvas,float w,float h,float scale,B& box,S& say,M& meter){
    using C=FLinearColor;
    const C ink(.006,.013,.029,.9),ivory(.96,.93,.81),rose(1,.21,.14),mana(.21,.78,1),teal(.22,.94,.7);
    auto stroke=[&](FVector2D start,FVector2D end,C hue,float thick){
        FCanvasLineItem item(start*scale,end*scale);
        item.SetColor(hue);item.LineThickness=thick*scale;canvas->DrawItem(item);
    };
    for(int i=0;i<2;i++){
        const C hue=i?C(1,.62,.17):C(.32,.85,1);
        const float x=i?w-472.f:22.f,y=h-133.f;
        const auto& body=G.party[i];const auto& state=G.player(i);
        const int spell=CouchSlots[i];
        const FString title=FString::Printf(TEXT("P%d   %s    ·    Lv %d"),i+1,UTF8_TO_TCHAR(Night::roster[body.type].name),state.characterLevel);
        box(x,y,450,114,ink);box(x,y,450,2,hue);
        say(x+13,y+9,title,20,hue,false,241);
        say(x+339,y+10,FString::Printf(TEXT("%d shards"),state.mana),18,teal,true,179);
        say(x+13,y+37,FString::Printf(TEXT("%d HP"),FMath::Max(0,FMath::CeilToInt(body.hp))),16,ivory);
        meter(x+100,y+43,148,body.hp/body.maxHp,rose,8);
        if(body.shield>0&&body.shieldTime>0)meter(x+100,y+39,148,body.shield/body.maxHp,mana,3);
        say(x+13,y+61,FString::Printf(TEXT("%d mana"),int(state.castMana)),16,mana);
        meter(x+100,y+67,148,state.castMana/state.maxMana,mana,8);
        meter(x+13,y+94,235,state.nextLevelXP?float(state.levelXP)/state.nextLevelXP:1.f,hue,3);
        say(x+352,y+41,UTF8_TO_TCHAR(G.spell(spell,i).name),19,ivory,true,174);
        say(x+352,y+71,ShortKey(LocalMouse(i)?GameplayKey(Trackpad?EKeys::E:EKeys::MiddleMouseButton):PadBinding(i,EKeys::Gamepad_RightShoulder))+TEXT("    Cast"),16,hue,true,174);
        if(body.hp>0){
            FVector2D at,tip;
            if(PC->ProjectWorldLocationToScreen(Pos(body.p,G.player(i).jumpHeight+WizardLift(i)+G.riderLift(i)+2.18f)*100.,at,true)){
                at/=scale;
                box(at.X-19,at.Y-25,38,22,ink);
                say(at.X,at.Y-23,i?TEXT("P2"):TEXT("P1"),16,hue,true);
            }
            const auto point=body.p+body.dir*1.53f;
            if(PC->ProjectWorldLocationToScreen(Pos(point,G.player(i).jumpHeight+WizardLift(i)+G.riderLift(i)+1.f)*100.,tip,true)){
                tip/=scale;
                const float radius=state.autoLocked?8:5;
                const C edge=state.autoLocked?ivory:hue;
                for(int a=0;a<12;a++){
                    auto pos=[&](int b){return tip+FVector2D(FMath::Cos(b*PI/6),FMath::Sin(b*PI/6))*radius;};
                    stroke(pos(a),pos(a+1),edge,2);
                }
            }
        }
        const auto& chain=state.counterChain;
        if(chain.left>0&&body.hp>0){
            const float until=G.untilCounterBeat(i),gate=x+60,mid=y-47;
            const bool active=until<=Sim::CounterTolerance;
            box(x,y-94,450,88,ink);
            say(x+14,y-91,FString::Printf(TEXT("P%d   ARCANE COUNTER     %d / %d"),i+1,chain.done,chain.count),17,hue);
            box(gate-26,mid-23,52,47,active?C(.42,.19,.02):C(.06,.15,.19));
            box(gate-2,mid-24,4,49,ivory);
            const FVector2D dir[]={{0,0},{-1,0},{1,0},{0,-1},{0,1}};
            for(int k=chain.done;k<chain.count;k++){
                const float nx=gate+57.f*(until/Sim::CounterBeat+k-chain.done);
                if(nx>x+430)break;
                const FVector2D center(nx,mid),v=dir[chain.pattern[k]],n(-v.Y,v.X);
                const C tint=active&&k==chain.done?ivory:hue;
                stroke(center-v*14,center+v*14,tint,4);
                for(int sign:{-1,1})stroke(center+v*14,center+n*sign*11,tint,4);
            }
            continue;
        }
        const int id=G.nearby(i);
        FString action;
        if(body.hp<=0)action=TEXT("Waiting for rescue");
        else if(G.executionTarget(i)>=0)action=TEXT("Execute");
        else if(id==0)action=G.ivoryKeys[i]?TEXT("Use ivory key"):TEXT("Spell chest   ·   400 shards");
        else if(((id>0&&id<=5)||id==13)&&(!G.adventure||G.clueGiven)){
            const auto& gate=G.arena().seals[id==13?5:id-1];
            action=FString(UTF8_TO_TCHAR(gate.name));
            if(gate.cost)action+=FString::Printf(TEXT("   ·   %d shards"),gate.cost);
        }else if(id==6)action=TEXT("Shield the party");
        else if(id==7)action=TEXT("Claim relic");
        else if(id==8)action=TEXT("Speak to Aster");
        else if(id==9||id==10)action=id==9?TEXT("Mount"):TEXT("Dismount");
        else if(id==11)action=G.encounterLeft()?TEXT("Clear the meadow"):TEXT("Enter the cave");
        else if(id==12)action=TEXT("Revive ally");
        else if(G.wardSite(i)>=0)action=TEXT("Hold to seal breach");
        if(!action.IsEmpty()){
            if(body.hp>0&&!(id==11&&G.encounterLeft()))action=ShortKey(LocalMouse(i)?GameplayKey(EKeys::F):PadBinding(i,EKeys::Gamepad_FaceButton_Left))+TEXT("    ")+action;
            box(x,y-39,450,32,ink);say(x+225,y-33,action,18,hue,true,414);
        }
    }
}

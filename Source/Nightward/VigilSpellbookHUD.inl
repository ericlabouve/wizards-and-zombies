// Inside DrawHUD. Leave the right half open for the live camera.
const auto& Preview=*PC->GuidePreview;
const auto& Hero=Night::roster[Id];
const auto& Spell=Hero.spells[Preview.slot];
const float Left=(CX-584*K)*.5f,Top=CY-336*K;
const FLinearColor Ink(.009f,.018f,.035f),Accent(.05f,.11f,.15f);
const FLinearColor Schools[]={Blue,{1,.52f,.26f},{.37f,1,.69f},{.78f,.53f,1}};
const FLinearColor Color=Schools[Id];
const auto CategoryColor=[&](const FString& Kind){
    if(Kind==TEXT("Attack"))return FLinearColor(1,.46f,.27f);
    if(Kind==TEXT("Healing"))return Schools[2];
    if(Kind==TEXT("Control"))return Schools[3];
    if(Kind==TEXT("Support"))return Gold;
    if(Kind==TEXT("Summon"))return FLinearColor(.42f,1,.94f);
    return Blue;
};
const auto Meaning=[](const FString& Kind){
    if(Kind==TEXT("Attack"))return TEXT("Deals damage to one or more enemies.");
    if(Kind==TEXT("Defense"))return TEXT("Absorbs incoming damage.");
    if(Kind==TEXT("Control"))return TEXT("Stops, stuns or moves enemies.");
    if(Kind==TEXT("Support"))return TEXT("Strengthens allies or weakens enemies.");
    if(Kind==TEXT("Healing"))return TEXT("Restores health to you or your allies.");
    if(Kind==TEXT("Summon"))return TEXT("Calls an ally to attack enemies.");
    return TEXT("");
};
if(Preview.firstPerson&&PC->bIllustratedHands&&PC->GripArt[Id]){
    for(int Side=0;Side<2;Side++){
        auto Image=LayoutGrip(Preview.scene,Side,CX,H,false);
        Image.TopLeft.X+=CX;
        DrawGripImage(Canvas,PC->GripArt[Id],Image,Side,FLinearColor::White);
    }
}
DrawRect(Ink,0,0,CX,H);
DrawRect(Gold,CX-K,0,K,H);
Write(TEXT("‹  Guides"),Left,Top+6*K,1.13f,Gold);
HitRect(Menu::Back,Left,Top,130*K,36*K);
Write(Txt(Hero.name)+TEXT("’s Spellbook"),Left,Top+43*K,2.05f,White);
for(int I=0;I<4;I++){
    const float X=Left+I*147*K,Y=Top+91*K;
    DrawRect(I==Id?Accent:Dark,X,Y,141*K,40*K);
    if(I==Id)DrawRect(Color,X,Y+38*K,141*K,2*K);
    Write(Txt(Night::roster[I].name),X+70*K,Y+9*K,1.18f,Schools[I],true);
    HitRect(Menu::PreviewWizard,X,Y,141*K,40*K,I);
}
Write(TEXT("Spell"),Left+16*K,Top+148*K,1.05f,Gold);
Write(TEXT("Category"),Left+280*K,Top+148*K,1.05f,Gold,true);
Write(TEXT("Mana"),Left+404*K,Top+148*K,1.05f,Gold,true);
Write(TEXT("Cooldown"),Left+521*K,Top+148*K,1.05f,Gold,true);
for(int I=0;I<10;I++){
    const auto& Entry=Hero.spells[I];
    const bool Active=I==Preview.slot;
    const float Y=Top+(174+I*46)*K;
    DrawRect(Active?Accent:Dark,Left,Y,584*K,44*K);
    if(Active)DrawRect(Color,Left,Y,3*K,44*K);
    Write(Txt(Entry.name),Left+16*K,Y+2*K,1.13f,Active?Color:White);
    const FString Source=I<3?TEXT("Starter"):I<7?FString::Printf(TEXT("Level %d"),2*(I-2)):TEXT("Chest only");
    Write((Learned&(1<<I))?FString(TEXT("✓  "))+Source:Source,Left+16*K,Y+24*K,.86f,Gold);
    const FString Kind=Txt(Entry.category);
    Write(Kind,Left+280*K,Y+11*K,1.04f,CategoryColor(Kind),true);
    Write(FString::FromInt(Night::spellManaCost(I)),Left+404*K,Y+11*K,1.08f,White,true);
    Write(FString::SanitizeFloat(Entry.cooldown,0)+TEXT("s"),Left+521*K,Y+11*K,1.08f,White,true);
    HitRect(Menu::PreviewSpell,Left,Y,584*K,44*K,I);
}
Write(TEXT("✓ Learned in Adventure      ·      Chest spells cost 400 shards"),Left,Top+650*K,.99f,White);
// Keep the result attached to this cast, independent of the saved run.
DrawRect(Dark,CX+20*K,20*K,278*K,43*K);
const FString Result=Preview.resetting?FString(TEXT("Targets restored")):
    FString::Printf(TEXT("%d / 5 hit    ·    %d defeated"),Preview.hitCount,Preview.killCount);
Write(Result,CX+159*K,32*K,1.06f,Preview.resetting?Schools[2]:White,true);
const int PreviewPods=Preview.scene.sentryAmmo(0);
if(PreviewPods>0){
    DrawRect(Dark,CX+20*K,64*K,278*K,29*K);
    Write(FString::Printf(TEXT("%d / %d pods remaining"),PreviewPods,Night::SentryCapacity),
          CX+159*K,69*K,1.f,Schools[2],true);
}
DrawRect(Dark,W-322*K,20*K,302*K,43*K);
Write(Preview.firstPerson?TEXT("C / X    Switch to third person"):TEXT("C / X    Switch to first person"),
      W-171*K,32*K,1.06f,Gold,true);
HitRect(Menu::View,W-322*K,20*K,302*K,43*K);
const float Caption=H-133*K;
// Separate health bars when a pull brings several heads close together.
FVector2D Bars[5];
int BarCount=0;
for(int I=0;I<5;++I){
    const auto& Target=Preview.scene.dead[I];
    if(Target.hp<=0 || Target.maxHp<=0)continue;
    const auto At=Canvas->Project(FVector(-100*Target.p.z,100*Target.p.x,205));
    if(At.Z<=0 || At.X<CX+24*K || At.X>W-24*K || At.Y>Caption-10*K)continue;
    float Y=At.Y;
    for(int J=0;J<BarCount;){
        if(FMath::Abs(At.X-Bars[J].X)<48*K && FMath::Abs(Y-Bars[J].Y)<9*K){
            Y=Bars[J].Y-10*K;
            J=0;
        }else ++J;
    }
    if(Y<(PreviewPods>0?99:70)*K)continue;
    Bars[BarCount++]=FVector2D(At.X,Y);
    const float Portion=FMath::Clamp(Target.hp/Target.maxHp,0.f,1.f);
    const FLinearColor Fill=Preview.resetting?Schools[2]:Target.hurt>0?White:
        Portion<.5f?FLinearColor(1,.18f,.12f):FLinearColor(1,.56f,.24f);
    DrawRect(Ink,At.X-23*K,Y,46*K,7*K);
    DrawRect(Fill,At.X-22*K,Y+K,44*K*Portion,5*K);
}
DrawRect(Dark,CX,Caption,CX,H-Caption);
Write(Txt(Spell.name),CX+24*K,Caption+14*K,1.7f,Color);
const FString Description=Txt(Spell.description);
float DescriptionWidth=0,DescriptionHeight=0;
GetTextSize(Description,DescriptionWidth,DescriptionHeight,GEngine->GetMediumFont(),K);
const float DescriptionScale=FMath::Min(1.05f,(CX-48*K)/FMath::Max(1.f,DescriptionWidth));
Write(Description,CX+24*K,Caption+56*K,DescriptionScale,White);
const FString Category=Txt(Spell.category);
Write(Category,CX+24*K,Caption+92*K,1.14f,CategoryColor(Category));
Write(Meaning(Category),CX+144*K,Caption+93*K,1.03f,White);
DrawRect(Accent,W-221*K,Caption+10*K,196*K,37*K);
Write(TEXT("A / Enter   Replay"),W-123*K,Caption+17*K,1.1f,Gold,true);
HitRect(Menu::PreviewSpell,W-221*K,Caption+10*K,196*K,37*K,Preview.slot);

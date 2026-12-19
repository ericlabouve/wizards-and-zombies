// Draw within the same virtual viewport and contribute all active choices
// to the shared mouse, directional keyboard and controller hit map.
Heading(TEXT("Feature Request"),FeatureHosted?TEXT("NIGHTWARD    /    PRIVATE FEEDBACK"):TEXT("NIGHTWARD    /    LOCAL FEEDBACK"));
Text(X,Y+139,TEXT("What would you like to add?"),22,White);
Text(X+Width-114,Y+139,FString::Printf(TEXT("%d / %d"),Idea.Len(),FFeatureFields::Limit),19,Idea.Len()==FFeatureFields::Limit?Gold:Fog);
Key(IdeaField,X,Y+160,Width,125,false,Editing==IdeaField,Blue);
{
    // Keep the caret visible even for a 2,500-character unbroken string.
    FString Draft=Idea;
    if(Editing==IdeaField)Draft.InsertAt(IdeaCursor,TCHAR('|'));
    if(Draft.IsEmpty())Draft=TEXT("Write an idea…");
    TArray<FIntPoint> Rows;
    int Active=0;
    for(int Start=0;Start<Draft.Len();){
        int End=FFeatureFields::EndOfRow(*Draft,Start,Draft.Len());
        if(Start<=IdeaCursor)Active=Rows.Num();
        Rows.Add({Start,End-Start});
        Start=End+int(End<Draft.Len()&&Draft[End]=='\n');
    }
    const int FirstRow=FMath::Clamp(Active-2,0,FMath::Max(0,Rows.Num()-5));
    for(int I=0;I<5&&FirstRow+I<Rows.Num();I++){
        const auto Row=Rows[FirstRow+I];
        Text(X+14,Y+178+22*I,Draft.Mid(Row.X,Row.Y),20,Idea.IsEmpty()?Fog:White,false,false,Width-35);
    }
    if(Rows.Num()>5)Rect(X+Width-8,Y+165+115.f*FirstRow/Rows.Num(),3,575.f/Rows.Num(),Gold);
}
const float Cell=(Width-30)*.25f;
auto Choice=[&](int Id,float Left,float Top,float Span,const TCHAR* Title,bool On,C Hue){
    Key(Id,Left,Top,Span,44,false,On,Hue);
    Frame(Left+12,Top+16,12,12,On?Hue:Fog);
    if(On)Rect(Left+15,Top+19,6,6,Hue);
    Text(Left+34,Top+22,Title,20,On?Ivory:White,false,false,Span-43);
};
Text(X,Y+327,TEXT("Game mode"),21,Gold);
Text(X,Y+384,TEXT("Wizards"),21,Gold);
Text(X,Y+441,TEXT("Levels"),21,Gold);
Text(X+105,Y+441,TEXT("All tags are optional. Choose as many wizards and levels as you like."),18,Fog,false,false,Width-105);
for(int I=0;I<3;I++)Choice(IdeaMode+I,X+(I+1)*(Cell+10),Y+305,Cell,I?IdeaTags.Modes[I]:TEXT("Any mode"),IdeaTags.Mode==I,Gold);
for(int I=0;I<4;I++){
    float Span=(Width-Cell-40)*.25f;
    Choice(IdeaWizard+I,X+Cell+10+I*(Span+10),Y+362,Span,IdeaTags.Wizards[I],IdeaTags.Wizard[I],Tint[I]);
}
for(int I=0;I<8;I++)if(IdeaTags.Visible(I)){
    Choice(IdeaLevel+I,X+(I%4)*(Cell+10),Y+465+(!IdeaTags.Mode&&I>=4?54:0),Cell,IdeaTags.Levels[I],IdeaTags.Level[I],Blue);
}
const TCHAR* Hint=Editing==IdeaField?TEXT("Enter to finish    ·    Shift + Enter for a new line    ·    ⌘V to paste    ·    ⌘C to copy"):
    FeatureHosted?TEXT("Submit sends your idea to the game owner for private review."):TEXT("Saved on this Mac only. Export to share with the owner.");
Text(X,Y+595,Note.IsEmpty()?FString(Hint):Note,20,Note.IsEmpty()?Fog:Gold,false,false,Width);
Button(Back,X,Y+626,176,56,TEXT("Close"));
if(!FeatureHosted||FeatureOwner)Button(ExportIdeas,X+190,Y+626,205,56,TEXT("Export all"));
Button(SaveIdea,X+Width-300,Y+626,300,56,FeatureBusy()?TEXT("Please wait…"):FeatureHosted?TEXT("Submit"):TEXT("Save locally"),true);
return;

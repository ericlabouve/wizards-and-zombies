#pragma once

#include "CoreMinimal.h"

class UWorld;
namespace Night { struct Simulation; struct Stormflight; }
namespace Vigil { struct FSceneState; }

// The controller advances the simulation first, then presents its events once.
class FVigilScene
{
public:
#if WITH_EDITOR
    static void PrepareMaterials();
#endif
    void Build(UWorld* World, const Night::Simulation& Game);
    void SetFirstPerson(bool bEnabled);
    void SetDungeonCutaway(bool bEnabled);
    void SetMeadowSignText(int Index,const FString& Title,const FString& Lesson);
    void SetHandArtwork(bool bShowArt);
    void SetCastScreenPoint(FVector2D NormalizedUV,int Seat=0);
    void SetFocusScreenPoint(FVector2D NormalizedUV,int Seat=0);
    void Update(const Night::Simulation& Game, float Dt);
    void UpdateStorm(const Night::Simulation& Game,const Night::Stormflight& Race,float Dt);
    void ResetSpellPreview(bool bWizardChanged);
    void Clear();

private:
    TSharedPtr<Vigil::FSceneState> State;
    bool bFirstPerson = false;
    bool bHandArt = false;
    FVector2D CastScreenPoint[2]={{.545,.50},{.545,.50}};
    FVector2D FocusScreenPoint[2]={{.25,.61},{.25,.61}};
};

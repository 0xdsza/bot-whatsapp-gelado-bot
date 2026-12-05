package whatsmiau

import (
 "testing"
 "go.mau.fi/whatsmeow"
 "go.mau.fi/whatsmeow/proto/waE2E"
 "google.golang.org/protobuf/proto"
)

func TestQuizHiddenNamesWireAndSingleOptionMenu(t *testing.T) {
 client := &whatsmeow.Client{}
 msg := client.BuildPollCreation("Quiz", []string{"A", "B", "C", "D"}, 1)
 if err := applyPollOptions(msg, &SendPollRequest{HideParticipantName:true, MessageVersion:6}); err != nil { t.Fatal(err) }
 wire, err := proto.Marshal(msg); if err != nil { t.Fatal(err) }
 decoded := &waE2E.Message{}
 if err := proto.Unmarshal(wire, decoded); err != nil { t.Fatal(err) }
 if !decoded.GetPollCreationMessageV6().GetHideParticipantName() { t.Fatal("hidden names absent from V6 protobuf") }
 if len(decoded.GetPollCreationMessageV6().GetOptions()) != 4 { t.Fatal("quiz options lost") }
 menu := client.BuildPollCreation("Próxima rodada?", []string{"▶️ Nova pergunta"}, 1)
 if len(menu.GetPollCreationMessage().GetOptions()) != 1 || menu.GetPollCreationMessage().GetSelectableOptionsCount() != 1 { t.Fatal("single option menu malformed") }
}

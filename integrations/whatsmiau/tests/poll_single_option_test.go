package dto
import (
 "testing"
 "github.com/go-playground/validator/v10"
)
func TestPollSingleOptionMenuValidation(t *testing.T) {
 v := validator.New()
 req := SendPollRequest{Number:"123@g.us",Name:"Próxima rodada?",SelectableCount:1,Values:[]string{"▶️ Nova pergunta"}}
 if err := v.Struct(req); err != nil { t.Fatal(err) }
 req.Values=nil
 if err := v.Struct(req); err == nil { t.Fatal("empty options accepted") }
 req.Values=make([]string,11)
 if err := v.Struct(req); err == nil { t.Fatal("more than ten options accepted") }
}

port module Profile exposing (main)

import Browser
import Html exposing (Html, a, button, div, h1, h2, input, option, p, select, span, text)
import Html.Attributes exposing (attribute, class, href, placeholder, readonly, type_, value)
import Html.Events exposing (on, onClick, onInput)
import Http
import Json.Decode as Decode
import Json.Encode as Encode
import Process
import Task



-- PORTS


port saveProfile : String -> Cmd msg


port saveSession : String -> Cmd msg


port clearProfile : () -> Cmd msg


port copyToClipboard : String -> Cmd msg


port clipboardCopied : (Bool -> msg) -> Sub msg



-- FLAGS


type alias Flags =
    { origin : String
    , session : String
    , storedProfile : Maybe StoredProfile
    }


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map3 Flags
        (Decode.oneOf [ Decode.field "origin" Decode.string, Decode.succeed "" ])
        (Decode.oneOf [ Decode.field "session" Decode.string, Decode.succeed "" ])
        (Decode.maybe (Decode.field "storedProfile" storedProfileDecoder))


storedProfileDecoder : Decode.Decoder StoredProfile
storedProfileDecoder =
    Decode.map5 StoredProfile
        (Decode.field "id" Decode.string)
        (Decode.field "nickname" Decode.string)
        (Decode.field "programme" Decode.string)
        (Decode.field "level" Decode.string)
        (Decode.field "mining_balance" Decode.string)



-- DATA


type alias StoredProfile =
    { id : String
    , nickname : String
    , programme : String
    , level : String
    , miningBalance : String
    }


type alias Invitee =
    { id : String
    , nickname : String
    , createdAt : String
    , rewarded : Bool
    }


type alias InviteStats =
    { inviteCount : Int
    , rewardedCount : Int
    , earned : String
    , invites : List Invitee
    }


type alias Faucet =
    { votes : Int
    , hoursLeft : Int
    , eligible : Bool
    , drippedThisWeek : Bool
    , week : String
    }


type alias Transfer =
    { id : String
    , fromUser : String
    , amount : String
    , createdAt : String
    }


storedProfileEncoder : StoredProfile -> Encode.Value
storedProfileEncoder profile =
    Encode.object
        [ ( "id", Encode.string profile.id )
        , ( "nickname", Encode.string profile.nickname )
        , ( "programme", Encode.string profile.programme )
        , ( "level", Encode.string profile.level )
        , ( "mining_balance", Encode.string profile.miningBalance )
        ]


refreshDecoder : Decode.Decoder ( StoredProfile, Bool, Maybe InviteStats )
refreshDecoder =
    Decode.map3
        (\user rank invites ->
            ( user, rank == 1, invites )
        )
        (Decode.field "user" storedProfileDecoder)
        (Decode.maybe (Decode.field "rank" Decode.int)
            |> Decode.map (Maybe.withDefault 0)
        )
        (Decode.maybe (Decode.field "invites" inviteStatsDecoder))


inviteStatsDecoder : Decode.Decoder InviteStats
inviteStatsDecoder =
    Decode.map4 InviteStats
        (Decode.field "invite_count" Decode.int)
        (Decode.field "rewarded_count" Decode.int)
        (Decode.field "earned" Decode.string)
        (Decode.field "invites" (Decode.list inviteeDecoder))


inviteeDecoder : Decode.Decoder Invitee
inviteeDecoder =
    Decode.map4 Invitee
        (Decode.field "id" Decode.string)
        (Decode.field "nickname" Decode.string)
        (Decode.field "created_at" Decode.string)
        (Decode.oneOf
            [ Decode.field "rewarded" Decode.bool
            , Decode.succeed False
            ]
        )


faucetDecoder : Decode.Decoder Faucet
faucetDecoder =
    Decode.map5 Faucet
        (Decode.field "votes" Decode.int)
        (Decode.field "hoursLeft" Decode.int)
        (Decode.field "eligible" Decode.bool)
        (Decode.field "drippedThisWeek" Decode.bool)
        (Decode.field "week" Decode.string)


transferDecoder : Decode.Decoder Transfer
transferDecoder =
    Decode.map4 Transfer
        (Decode.field "id" Decode.string)
        (Decode.field "from_user" Decode.string)
        (Decode.oneOf
            [ Decode.map String.fromFloat Decode.float
            , Decode.string
            , Decode.map String.fromInt Decode.int
            ]
            |> Decode.field "amount"
        )
        (Decode.field "created_at" Decode.string)


recipientDecoder : Decode.Decoder ( String, String )
recipientDecoder =
    Decode.map2 (\id nickname -> ( id, nickname ))
        (Decode.field "id" Decode.string)
        (Decode.field "nickname" Decode.string)



-- MODEL


type AuthMode
    = Login
    | Enroll


type alias AuthReply =
    { ok : Bool
    , token : Maybe String
    , code : Maybe String
    , message : Maybe String
    }


type alias Model =
    { origin : String
    , session : String
    , me : Maybe StoredProfile
    , genesis : Bool
    , formNickname : String
    , formFullName : String
    , formProgramme : String
    , formLevel : String
    , msg : String
    , invites : Maybe InviteStats
    , copied : Bool
    , faucet : Maybe Faucet
    , faucetLoading : Bool
    , password : String
    , loginMsg : String
    , to_ : String
    , amount : String
    , sendMsg : String
    , history : List Transfer
    }


init : Decode.Value -> ( Model, Cmd Msg )
init rawFlags =
    let
        flags =
            case Decode.decodeValue flagsDecoder rawFlags of
                Ok decoded ->
                    decoded

                Err _ ->
                    { origin = "", session = "", storedProfile = Nothing }
    in
    let
        model =
            { origin = flags.origin
            , session = flags.session
            , me = flags.storedProfile
            , genesis = False
            , formNickname = ""
            , formFullName = ""
            , formProgramme = "PHYS"
            , formLevel = "100L"
            , msg = ""
            , invites = Nothing
            , copied = False
            , faucet = Nothing
            , faucetLoading = False
            , password = ""
            , loginMsg = ""
            , to_ = ""
            , amount = ""
            , sendMsg = ""
            , history = []
            }
    in
    case flags.storedProfile of
        Just stored ->
            ( model
            , Cmd.batch
                [ refreshCmd stored.id
                , loadHistoryCmd stored.id flags.session
                , loadFaucetCmd stored.id
                ]
            )

        Nothing ->
            ( model, Cmd.none )


refreshCmd : String -> Cmd Msg
refreshCmd id =
    Http.get
        { url = "/api/profile?id=" ++ id
        , expect =
            Http.expectStringResponse GotRefresh <|
                \response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            decodeOk refreshDecoder body

                        _ ->
                            Err (Http.BadBody "")
        }


loadFaucetCmd : String -> Cmd Msg
loadFaucetCmd id =
    Http.get
        { url = "/api/faucet?user_id=" ++ id
        , expect =
            Http.expectStringResponse GotFaucet <|
                \response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            decodeOk faucetDecoder body

                        _ ->
                            Err (Http.BadBody "")
        }


loadHistoryCmd : String -> String -> Cmd Msg
loadHistoryCmd id session =
    Http.request
        { method = "GET"
        , url = "/api/wallet/send?user_id=" ++ id
        , headers =
            if session == "" then
                []

            else
                [ Http.header "authorization" ("Bearer " ++ session) ]
        , body = Http.emptyBody
        , expect =
            Http.expectStringResponse GotHistory <|
                \response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            decodeField "transfers" (Decode.list transferDecoder) body

                        _ ->
                            Err (Http.BadBody "")
        , timeout = Nothing
        , tracker = Nothing
        }


decodeOk : Decode.Decoder a -> String -> Result Http.Error a
decodeOk decoder body =
    case Decode.decodeString (Decode.field "ok" Decode.bool) body of
        Ok True ->
            case Decode.decodeString decoder body of
                Ok value ->
                    Ok value

                Err e ->
                    Err (Http.BadBody (Decode.errorToString e))

        _ ->
            Err (Http.BadBody "")


decodeField : String -> Decode.Decoder a -> String -> Result Http.Error a
decodeField fieldName decoder body =
    case Decode.decodeString (Decode.field fieldName decoder) body of
        Ok value ->
            Ok value

        Err e ->
            Err (Http.BadBody (Decode.errorToString e))



-- UPDATE


type Field
    = Nickname
    | FullName
    | Programme
    | Level


type Msg
    = FormChanged Field String
    | Create
    | GotCreate (Result Http.Error ( Bool, Maybe StoredProfile, Maybe String ))
    | GotRefresh (Result Http.Error ( StoredProfile, Bool, Maybe InviteStats ))
    | GotFaucet (Result Http.Error Faucet)
    | GotHistory (Result Http.Error (List Transfer))
    | PasswordChanged String
    | AuthRequested AuthMode
    | GotAuth (Result Http.Error AuthReply)
    | ToChanged String
    | AmountChanged String
    | Send
    | GotRecipient (Result Http.Error ( String, String ))
    | GotSend (Result Http.Error ( Bool, Maybe String ))
    | SignOut
    | CopyInvite
    | GotClipboard Bool
    | CopiedOff


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        FormChanged field v ->
            ( case field of
                Nickname ->
                    { model | formNickname = v }

                FullName ->
                    { model | formFullName = v }

                Programme ->
                    { model | formProgramme = v }

                Level ->
                    { model | formLevel = v }
            , Cmd.none
            )

        Create ->
            ( { model | msg = "Creating…" }
            , Http.post
                { url = "/api/profile"
                , body =
                    Http.jsonBody
                        (Encode.object
                            [ ( "nickname", Encode.string model.formNickname )
                            , ( "full_name", Encode.string model.formFullName )
                            , ( "programme", Encode.string model.formProgramme )
                            , ( "level", Encode.string model.formLevel )
                            ]
                        )
                , expect =
                    Http.expectStringResponse GotCreate <|
                        \response ->
                            case response of
                                Http.GoodStatus_ _ body ->
                                    decodeCreate body

                                Http.BadStatus_ _ body ->
                                    decodeCreateError body

                                _ ->
                                    Ok ( False, Nothing, Just "Failed." )
                }
            )

        GotCreate (Ok ( True, Just user, _ )) ->
            ( { model | me = Just user, msg = "Handle created!" }
            , saveProfile (Encode.encode 0 (storedProfileEncoder user))
            )

        GotCreate (Ok ( _, _, Just message )) ->
            ( { model | msg = message }, Cmd.none )

        GotCreate _ ->
            ( { model | msg = "Network error." }, Cmd.none )

        GotRefresh (Ok ( user, isGenesis, invites )) ->
            ( { model
                | me = Just user
                , genesis = isGenesis
                , invites =
                    case invites of
                        Just _ ->
                            invites

                        Nothing ->
                            model.invites
                , faucetLoading = True
              }
            , Cmd.batch
                [ saveProfile (Encode.encode 0 (storedProfileEncoder user))
                , loadFaucetCmd user.id
                ]
            )

        GotRefresh _ ->
            ( model, Cmd.none )

        GotFaucet (Ok faucet) ->
            ( { model | faucet = Just faucet, faucetLoading = False }, Cmd.none )

        GotFaucet _ ->
            ( { model | faucet = Nothing, faucetLoading = False }, Cmd.none )

        GotHistory (Ok transfers) ->
            ( { model | history = List.take 10 transfers }, Cmd.none )

        GotHistory _ ->
            ( model, Cmd.none )

        PasswordChanged v ->
            ( { model | password = v }, Cmd.none )

        AuthRequested mode ->
            case model.me of
                Nothing ->
                    ( model, Cmd.none )

                Just me ->
                    if model.password == "" then
                        ( model, Cmd.none )

                    else
                        ( { model | loginMsg = authBusyMessage mode }
                        , Http.post
                            { url = "/api/auth/session"
                            , body =
                                Http.jsonBody
                                    (Encode.object
                                        ([ ( "user_id", Encode.string me.id )
                                         , ( "password", Encode.string model.password )
                                         ]
                                            ++ (if mode == Enroll then
                                                    [ ( "enroll", Encode.bool True ) ]

                                                else
                                                    []
                                               )
                                        )
                                    )
                            , expect = authExpect
                            }
                        )

        GotAuth (Ok reply) ->
            if reply.ok && reply.token /= Nothing then
                let
                    token =
                        Maybe.withDefault "" reply.token
                in
                ( { model
                    | session = token
                    , password = ""
                    , loginMsg = "Signed in — wallet unlocked."
                  }
                , saveSession token
                )

            else
                ( { model | loginMsg = authFailureReply reply }, Cmd.none )

        GotAuth _ ->
            ( { model | loginMsg = "Network error." }, Cmd.none )

        ToChanged v ->
            ( { model | to_ = v }, Cmd.none )

        AmountChanged v ->
            ( { model | amount = v }, Cmd.none )

        Send ->
            case model.me of
                Nothing ->
                    ( { model | sendMsg = "No wallet loaded." }, Cmd.none )

                Just me ->
                    ( { model | sendMsg = "Sending…" }
                    , Http.get
                        { url = "/api/profile?nickname=" ++ model.to_
                        , expect =
                            Http.expectStringResponse GotRecipient <|
                                \response ->
                                    case response of
                                        Http.GoodStatus_ _ body ->
                                            decodeField "user" recipientDecoder body

                                        _ ->
                                            Err (Http.BadBody "")
                        }
                    )

        GotRecipient (Ok ( targetId, targetNickname )) ->
            case model.me of
                Nothing ->
                    ( { model | sendMsg = "No wallet loaded." }, Cmd.none )

                Just me ->
                    if model.session == "" then
                        ( { model | sendMsg = "Locked — unlock your wallet above first." }, Cmd.none )

                    else
                        ( model
                        , Http.request
                            { method = "POST"
                            , url = "/api/wallet/send"
                            , headers = [ Http.header "authorization" ("Bearer " ++ model.session) ]
                            , body =
                                Http.jsonBody
                                    (Encode.object
                                        [ ( "from_user_id", Encode.string me.id )
                                        , ( "to_user_id", Encode.string targetId )
                                        , ( "amount", Encode.string model.amount )
                                        ]
                                    )
                            , expect =
                                Http.expectStringResponse GotSend <|
                                    \response ->
                                        case response of
                                            Http.GoodStatus_ _ body ->
                                                decodeSend body targetNickname

                                            Http.BadStatus_ _ body ->
                                                decodeSendError body targetNickname

                                            _ ->
                                                Ok ( False, Just "Send failed." )
                            , timeout = Nothing
                            , tracker = Nothing
                            }
                        )

        GotRecipient _ ->
            ( { model | sendMsg = "Recipient not found — check the handle." }, Cmd.none )

        GotSend (Ok ( True, Just message )) ->
            ( { model | sendMsg = message, to_ = "", amount = "" }
            , case model.me of
                Just me ->
                    Cmd.batch [ refreshCmd me.id, loadHistoryCmd me.id model.session ]

                Nothing ->
                    Cmd.none
            )

        GotSend (Ok ( _, Just message )) ->
            ( { model | sendMsg = message }, Cmd.none )

        GotSend _ ->
            ( { model | sendMsg = "Send failed." }, Cmd.none )

        SignOut ->
            ( { model | me = Nothing, genesis = False, invites = Nothing, faucet = Nothing }
            , clearProfile ()
            )

        CopyInvite ->
            case model.me of
                Just me ->
                    ( model, copyToClipboard (model.origin ++ "/join?ref=" ++ me.id) )

                Nothing ->
                    ( model, Cmd.none )

        GotClipboard True ->
            ( { model | copied = True, sendMsg = "Invite link copied — anyone opening it credits you on their first win." }
            , Task.perform (always CopiedOff) (Process.sleep 1800)
            )

        GotClipboard False ->
            ( model, Cmd.none )

        CopiedOff ->
            ( { model | copied = False }, Cmd.none )


authBusyMessage : AuthMode -> String
authBusyMessage mode =
    case mode of
        Login ->
            "Signing in…"

        Enroll ->
            "Locking wallet…"


authFailureMessage : String -> String
authFailureMessage code =
    if code == "NOT_ENROLLED" then
        "No password yet — set one below to lock this wallet."

    else
        "Sign-in failed."


authFailureReply : AuthReply -> String
authFailureReply reply =
    case reply.code of
        Just code ->
            authFailureMessage code

        Nothing ->
            Maybe.withDefault "Sign-in failed." reply.message


authExpect : Http.Expect Msg
authExpect =
    Http.expectStringResponse GotAuth <|
        \response ->
            case response of
                Http.GoodStatus_ _ body ->
                    decodeAuth body

                Http.BadStatus_ _ body ->
                    decodeAuth body

                _ ->
                    Err (Http.BadBody "")


decodeAuth : String -> Result Http.Error AuthReply
decodeAuth body =
    Decode.decodeString
        (Decode.map4 AuthReply
            (Decode.field "ok" Decode.bool)
            (Decode.maybe (Decode.field "token" Decode.string))
            (Decode.maybe (Decode.field "code" Decode.string))
            (Decode.maybe (Decode.field "message" Decode.string))
        )
        body
        |> Result.mapError (\e -> Http.BadBody (Decode.errorToString e))


decodeCreate : String -> Result Http.Error ( Bool, Maybe StoredProfile, Maybe String )
decodeCreate body =
    Decode.decodeString
        (Decode.map3
            (\ok user message -> ( ok, user, message ))
            (Decode.field "ok" Decode.bool)
            (Decode.maybe (Decode.field "user" storedProfileDecoder))
            (Decode.maybe (Decode.field "message" Decode.string))
        )
        body
        |> Result.mapError (\e -> Http.BadBody (Decode.errorToString e))


decodeCreateError : String -> Result Http.Error ( Bool, Maybe StoredProfile, Maybe String )
decodeCreateError body =
    case Decode.decodeString (Decode.maybe (Decode.field "message" Decode.string)) body of
        Ok (Just message) ->
            Ok ( False, Nothing, Just message )

        _ ->
            Ok ( False, Nothing, Just "Failed." )


decodeSend : String -> String -> Result Http.Error ( Bool, Maybe String )
decodeSend body targetNickname =
    case Decode.decodeString (Decode.field "ok" Decode.bool) body of
        Ok True ->
            Ok ( True, Just ("Sent — to @" ++ targetNickname) )

        _ ->
            decodeSendError body targetNickname


decodeSendError : String -> String -> Result Http.Error ( Bool, Maybe String )
decodeSendError body _ =
    case Decode.decodeString (Decode.maybe (Decode.field "message" Decode.string)) body of
        Ok (Just message) ->
            Ok ( False, Just message )

        _ ->
            Ok ( False, Just "Send failed." )



-- VIEW


programmes : List String
programmes =
    [ "PHYS", "ANAT", "BIOCHEM", "MBBS", "PHARM", "NURS", "BMLS", "COMMED" ]


levels : List String
levels =
    [ "100L", "200L", "300L", "400L", "500L", "600L" ]


selectView : String -> List String -> (String -> Msg) -> String -> Html Msg
selectView classes options onChangeMsg current =
    select [ class classes, onInput onChangeMsg ]
        (List.map
            (\o ->
                option [ value o, Html.Attributes.selected (o == current) ] [ text o ]
            )
            options
        )


view : Model -> Html Msg
view model =
    let
        inviteLink =
            case model.me of
                Just me ->
                    model.origin ++ "/join?ref=" ++ me.id

                Nothing ->
                    ""

        balanceText =
            case model.me of
                Just me ->
                    String.fromFloat (Maybe.withDefault 0 (String.toFloat me.miningBalance)) ++ " $PHY"

                Nothing ->
                    ""
    in
    div [ class "mx-auto max-w-md px-4 py-8 pb-24" ]
        ([ p [ class "kicker text-brick" ] [ text "your wallet" ]
         , h1 [ class "mt-2 text-4xl sm:text-5xl" ] [ text "PROFILE." ]
         , div [ class "mt-3 flex flex-wrap gap-2" ]
            [ a [ href "/app", class "brutal-tag" ] [ text "← what moved" ]
            , a [ href "/app/messages", class "brutal-tag" ] [ text "messages" ]
            , a [ href "/app/game", class "brutal-tag" ] [ text "game" ]
            , a [ href "/app/admin", class "brutal-tag" ] [ text "admin log" ]
            ]
         ]
            ++ (case model.me of
                    Nothing ->
                        [ createCard model ]

                    Just me ->
                        [ identityCard model me
                        , lockCard model me
                        , walletCard model me balanceText
                        , faucetCard model
                        , inviteCard model inviteLink
                        , if model.msg /= "" then
                            p [ class "font-mono text-[11px] text-ink/60" ] [ text model.msg ]

                          else
                            text ""
                        ]
               )
        )


createCard : Model -> Html Msg
createCard model =
    div [ class "mt-4 space-y-2 brutal-card p-4" ]
        [ input
            [ value model.formNickname
            , onInput (FormChanged Nickname)
            , placeholder "handle e.g. alex_02"
            , class "w-full rounded-lg border border-sky/30 px-3 py-2 text-sm"
            ]
            []
        , input
            [ value model.formFullName
            , onInput (FormChanged FullName)
            , placeholder "full name (optional shown)"
            , class "w-full rounded-lg border border-sky/30 px-3 py-2 text-sm"
            ]
            []
        , div [ class "flex gap-2" ]
            [ selectView "flex-1 rounded-lg border border-sky/30 px-3 py-2 text-sm" programmes (FormChanged Programme) model.formProgramme
            , selectView "flex-1 rounded-lg border border-sky/30 px-3 py-2 text-sm" levels (FormChanged Level) model.formLevel
            ]
        , button [ onClick Create, class "brutal-btn w-full" ] [ text "Create handle" ]
        , if model.msg /= "" then
            p [ class "font-mono text-[11px] text-ink/60" ] [ text model.msg ]

          else
            text ""
        , p [ class "font-mono text-[10px] text-ink/60" ]
            [ text "lowercase, _ and a digit — e.g. alex_02" ]
        ]


identityCard : Model -> StoredProfile -> Html Msg
identityCard model me =
    div [ class "brutal-card p-4" ]
        ([ p [ class "text-lg font-black" ] [ text ("@" ++ me.nickname) ] ]
            ++ (if model.genesis then
                    [ p [ class "brutal-tag brutal-tag--coral mt-1" ]
                        [ text "★ Genesis wallet — first on the chain" ]
                    ]

                else
                    []
               )
            ++ [ p [ class "font-mono text-xs text-ink/60" ]
                    [ text (me.programme ++ " · " ++ me.level) ]
               , button [ onClick SignOut, class "mt-2 text-xs text-brick" ]
                    [ text "Sign out" ]
               ]
        )


lockCard : Model -> StoredProfile -> Html Msg
lockCard model _ =
    div [ class "brutal-card p-4" ]
        [ p [ class "font-mono text-[11px] uppercase text-ink/65" ] [ text "Wallet lock" ]
        , div [ class "mt-2 flex gap-2" ]
            [ input
                [ value model.password
                , onInput PasswordChanged
                , placeholder "password (8+ chars)"
                , type_ "password"
                , class "flex-1 rounded-lg border border-sky/30 px-3 py-2 text-sm"
                ]
                []
            , button [ onClick (AuthRequested Login), class "brutal-btn brutal-btn--ink" ]
                [ text "Unlock" ]
            , button [ onClick (AuthRequested Enroll), class "brutal-btn brutal-btn--white" ]
                [ text "Lock" ]
            ]
        , p [ class "mt-1 font-mono text-[10px] text-ink/60" ]
            [ text "Lock sets the password once, forever. Unlock opens the session." ]
        , if model.loginMsg /= "" then
            p [ class "mt-1 font-mono text-[11px] text-ink/60" ] [ text model.loginMsg ]

          else
            text ""
        ]


walletCard : Model -> StoredProfile -> String -> Html Msg
walletCard model me balanceText =
    div [ class "brutal-card p-4" ]
        [ p [ class "font-mono text-[11px] uppercase text-ink/65" ] [ text "Wallet" ]
        , p [ class "text-2xl font-black" ] [ text balanceText ]
        , div [ class "mt-3 flex gap-2" ]
            [ input
                [ value model.to_
                , onInput ToChanged
                , placeholder "send to @handle"
                , class "flex-1 rounded-lg border border-sky/30 px-3 py-2 text-sm"
                ]
                []
            , input
                [ value model.amount
                , onInput AmountChanged
                , placeholder "0.00"
                , attribute "inputmode" "decimal"
                , class "w-24 rounded-lg border border-sky/30 px-3 py-2 text-sm"
                ]
                []
            , button [ onClick Send, class "brutal-btn" ] [ text "Send" ]
            ]
        , if model.sendMsg /= "" then
            p [ class "mt-1 font-mono text-[11px] text-ink/60" ] [ text model.sendMsg ]

          else
            text ""
        , p [ class "mt-1 font-mono text-[10px] text-ink/60" ]
            [ text "Sends burn 2% (min 0.01) — flow pays for scarcity." ]
        , if not (List.isEmpty model.history) then
            div [ class "mt-3 border-t border-sky/20 pt-2" ]
                ([ p [ class "font-mono text-[10px] uppercase text-ink/60" ] [ text "Recent moves" ] ]
                    ++ List.map (historyLine me.id) model.history
                )

          else
            text ""
        , a [ href "/app/roadmap", class "mt-3 block text-sm font-bold text-accent" ]
            [ text "Vote on the Road →" ]
        ]


historyLine : String -> Transfer -> Html msg
historyLine myId transfer =
    p [ class "mt-1 font-mono text-[11px] text-ink/60", attribute "data-transfer" transfer.id ]
        [ text
            ((if transfer.fromUser == myId then
                "sent " ++ transfer.amount

              else
                "got " ++ transfer.amount
             )
                ++ " · "
                ++ String.replace "T" " " (String.slice 5 16 transfer.createdAt)
            )
        ]


faucetCard : Model -> Html Msg
faucetCard model =
    div [ class "brutal-card p-4" ]
        ([ div [ class "flex items-center justify-between" ]
            [ p [ class "font-mono text-[11px] uppercase tracking-widest text-ink/65" ]
                [ text "Faucet · 1 $PHY/week" ]
            , span [ class "rounded-full bg-ink px-2 py-1 font-mono text-[10px] font-bold text-white" ]
                [ text (Maybe.map .week model.faucet |> Maybe.withDefault "—") ]
            ]
         ]
            ++ (if model.faucetLoading then
                    [ p [ class "mt-2 font-mono text-xs text-ink/60" ] [ text "Checking faucet…" ] ]

                else
                    case model.faucet of
                        Just faucet ->
                            faucetBody faucet

                        Nothing ->
                            [ p [ class "mt-2 rounded-xl border border-sky/20 bg-paper px-3 py-2 font-mono text-xs text-ink/60" ]
                                [ text "Faucet status: connect wallet to check — needs 3 votes + 24h for 1 PHY/week" ]
                            , p [ class "mt-1 font-mono text-[10px] text-ink/60" ]
                                [ text "Vote on 3 timetable slips + wait 24h from handle creation. One drip per ISO week." ]
                            ]
               )
            ++ [ p [ class "mt-2 font-mono text-[10px] text-ink/60" ]
                    [ text "Flow feeds itself — verify → earn → faucet drips. No new tables." ]
               ]
        )


faucetBody : Faucet -> List (Html msg)
faucetBody faucet =
    let
        timeText =
            if faucet.hoursLeft > 0 then
                ", " ++ String.fromInt faucet.hoursLeft ++ "h to go"

            else
                ", ✓ time met"

        stateText =
            if faucet.drippedThisWeek then
                " · dripped this week"

            else if faucet.eligible then
                " · eligible — drips Monday"

            else
                " · not yet eligible"

        pill ok label =
            span
                [ class
                    ("rounded-full px-2.5 py-1 font-bold "
                        ++ (if ok then "bg-forest text-white" else "bg-sky/20 text-ink/60")
                    )
                ]
                [ text label ]
    in
    [ p [ class "mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-mono text-xs font-bold text-ink" ]
        [ text ("Faucet status: " ++ String.fromInt faucet.votes ++ "/3 votes" ++ timeText ++ stateText) ]
    , p [ class "mt-2 font-mono text-[11px] leading-relaxed text-ink/60" ]
        [ text "Needs "
        , span [ class "font-bold text-ink/80" ] [ text "3 votes" ]
        , text " + account older than "
        , span [ class "font-bold text-ink/80" ] [ text "24h" ]
        , text " for the "
        , span [ class "font-bold text-ink/80" ] [ text "1 PHY/week" ]
        , text " drip. One drip per ISO week, separate ledger from the lottery mint."
        , if faucet.eligible && not faucet.drippedThisWeek then
            span [ class "ml-1 rounded-full bg-forest/10 px-2 py-0.5 font-bold text-forest" ]
                [ text "✓ eligible" ]

          else
            text ""
        ]
    , div [ class "mt-2 flex gap-1.5 font-mono text-[10px]" ]
        [ pill (faucet.votes >= 3) (String.fromInt faucet.votes ++ "/3 votes")
        , pill (faucet.hoursLeft == 0)
            (if faucet.hoursLeft == 0 then
                "✓ 24h met"

             else
                String.fromInt faucet.hoursLeft ++ "h to go"
            )
        , pill faucet.eligible
            (if faucet.eligible then
                "eligible"

             else
                "locked"
            )
        ]
    ]


inviteCard : Model -> String -> Html Msg
inviteCard model inviteLink =
    div [ class "brutal-card p-5" ]
        ([ p [ class "font-mono text-[11px] uppercase tracking-widest text-ink/65" ]
            [ text "Invite · 0.5 $PHY on their first win" ]
         , h2 [ class "font-display mt-1 text-xl font-black tracking-tight" ] [ text "Grow the node" ]
         , p [ class "mt-1 text-sm leading-relaxed text-ink/60" ]
            [ text "Share your link. When someone you invited wins their first round, you get 0.5 $PHY — once per invitee, no cost to them." ]
         , div [ class "mt-3 flex gap-2" ]
            [ input
                [ readonly True
                , value inviteLink
                , class "flex-1 rounded-xl border border-sky/30 bg-paper px-3 py-2.5 font-mono text-xs text-ink/80"
                ]
                []
            , button
                [ onClick CopyInvite
                , class
                    ("shrink-0 rounded-full px-4 py-2.5 text-sm font-bold text-white transition "
                        ++ (if model.copied then "bg-forest" else "bg-accent hover:bg-accent/90")
                    )
                ]
                [ text
                    (if model.copied then
                        "Copied"

                     else
                        "Copy"
                    )
                ]
            ]
         , p [ class "mt-1 font-mono text-[10px] text-ink/60" ]
            [ text "Anyone opening the link joins with your id as invited_by." ]
         ]
            ++ inviteStatsView model.invites
        )


inviteStatsView : Maybe InviteStats -> List (Html msg)
inviteStatsView maybeInvites =
    let
        countText get =
            case maybeInvites of
                Just invites ->
                    get invites

                Nothing ->
                    "—"

        earnedText =
            case maybeInvites of
                Just invites ->
                    String.fromFloat (Maybe.withDefault 0 (String.toFloat invites.earned))

                Nothing ->
                    "0.00"
    in
    [ div [ class "mt-4 grid grid-cols-3 gap-2" ]
        [ div [ class "rounded-xl border border-sky/20 bg-paper px-3 py-3 text-center" ]
            [ p [ class "font-display text-xl font-black" ] [ text (countText (.inviteCount >> String.fromInt)) ]
            , p [ class "font-mono text-[10px] uppercase tracking-wide text-ink/65" ] [ text "Invited" ]
            ]
        , div [ class "rounded-xl border border-sky/20 bg-paper px-3 py-3 text-center" ]
            [ p [ class "font-display text-xl font-black" ] [ text (countText (.rewardedCount >> String.fromInt)) ]
            , p [ class "font-mono text-[10px] uppercase tracking-wide text-ink/65" ] [ text "Rewarded" ]
            ]
        , div [ class "rounded-xl border border-forest/20 bg-forest/10 px-3 py-3 text-center" ]
            [ p [ class "font-display text-xl font-black text-forest" ] [ text ("+" ++ earnedText) ]
            , p [ class "font-mono text-[10px] uppercase tracking-wide text-ink/65" ] [ text "$PHY earned" ]
            ]
        ]
    , case maybeInvites of
        Just invites ->
            if not (List.isEmpty invites.invites) then
                div [ class "mt-4 border-t border-sky/20 pt-3" ]
                    ([ p [ class "font-mono text-[10px] uppercase tracking-wide text-ink/60" ]
                        [ text "Recent invites" ]
                     , div [ class "mt-2 space-y-1" ]
                        (List.map inviteeLine invites.invites)
                     ]
                    )

            else
                p [ class "mt-3 font-mono text-[11px] text-ink/60" ]
                    [ text "No invites yet — copy the link and bring the cohort." ]

        Nothing ->
            p [ class "mt-3 font-mono text-[11px] text-ink/60" ]
                [ text "No invites yet — copy the link and bring the cohort." ]
    ]


inviteeLine : Invitee -> Html msg
inviteeLine invitee =
    div [ class "flex items-center justify-between rounded-lg bg-paper px-3 py-2 font-mono text-xs" ]
        [ span [ class "font-bold text-ink" ] [ text ("@" ++ invitee.nickname) ]
        , span [ class "text-ink/65" ] [ text invitee.createdAt ]
        , span
            [ class
                ("rounded-full px-2 py-0.5 text-[10px] font-bold "
                    ++ (if invitee.rewarded then "bg-forest text-white" else "bg-sky/20 text-ink/60")
                )
            ]
            [ text
                (if invitee.rewarded then
                    "+0.5 paid"

                 else
                    "pending"
                )
            ]
        ]



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    clipboardCopied GotClipboard



-- MAIN


main : Program Decode.Value Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }

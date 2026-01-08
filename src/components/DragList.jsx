import { useState, useEffect } from 'react'
import './DragList.css'
import TEAMS from '../data/teams'

export default function DragList({ initial = TEAMS }) {
  // helper to normalize an input array (strings or objects) into {id,name,owner?}
  const normalize = (arr) =>
    arr.map((t, i) =>
      typeof t === 'string'
        ? { id: i + 1, name: t, owner: null, protection: 0 }
        : { id: t.id ?? i + 1, name: t.name ?? String(t), owner: t.owner ?? null, protection: t.protection ?? 0 }
    )

  const [items, setItems] = useState(() => normalize(initial))
  const [openIdx, setOpenIdx] = useState(null)
  const [openMode, setOpenMode] = useState('main')
  const [showSimulateModal, setShowSimulateModal] = useState(false)
  const [simulatedResults, setSimulatedResults] = useState([])
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [simulationStats, setSimulationStats] = useState({})
  // derive simple name list from TEAMS (TEAMS may contain objects)
  const teamNames = TEAMS.map((t) => (typeof t === 'string' ? t : t.name))
  
  // Lottery odds for top 6 picks
  const odds = [32, 16, 8, 4, 2, 1]

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      // Check if click is outside the assign-menu
      const assignMenu = document.querySelector('.assign-menu')
      const assignBtn = document.querySelector('.assign-btn')
      if (assignMenu && !assignMenu.contains(e.target) && !assignBtn?.contains(e.target)) {
        setOpenIdx(null)
        setOpenMode('main')
      }
    }

    if (openIdx !== null) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [openIdx])

  function onDragStart(e, index) {
    e.dataTransfer.setData('text/plain', String(index))
    e.dataTransfer.effectAllowed = 'move'
  }

  function onDragOver(e) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  function onDrop(e, targetIndex) {
    e.preventDefault()
    const sourceIndex = Number(e.dataTransfer.getData('text/plain'))
    if (Number.isNaN(sourceIndex)) return
    if (sourceIndex === targetIndex) return

    setItems((prev) => {
      const copy = [...prev]
      const [moved] = copy.splice(sourceIndex, 1)
      copy.splice(targetIndex, 0, moved)
      return copy
    })
  }

  function randomise() {
    // Shuffle ALL 14 cards completely randomly with even distribution
    setItems((prev) => {
      const copy = [...prev]
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy
    })
  }

  function simulate() {
    // Generate lottery results for top 6 picks based on weighted odds
    const lotteryOdds = [32, 16, 8, 4, 2, 1]
    const top6Teams = items.slice(0, 6)
    const result = [...top6Teams]
    
    // Weighted shuffle: for each of the top 6 positions, pick a random team from remaining teams
    for (let pos = 0; pos < 6; pos++) {
      const remaining = result.slice(pos)
      const totalOdds = remaining.reduce((sum, _, i) => sum + lotteryOdds[pos + i], 0)
      let random = Math.random() * totalOdds
      
      let selected = 0
      for (let i = 0; i < remaining.length; i++) {
        random -= lotteryOdds[pos + i]
        if (random <= 0) {
          selected = i
          break
        }
      }
      
      // Swap the selected team to the current position
      const temp = result[pos]
      result[pos] = result[pos + selected]
      result[pos + selected] = temp
    }
    
    setSimulatedResults(result)
    setShowSimulateModal(true)
  }

  function runMultipleSimulations(count = 50) {
    const stats = {}
    
    // Initialize stats for all possible beneficiaries (teams and owners)
    const allTeams = new Set()
    items.forEach(team => {
      allTeams.add(team.name)
      if (team.owner) allTeams.add(team.owner)
    })
    
    allTeams.forEach(teamName => {
      stats[teamName] = new Array(6).fill(0)
    })
    
    // Run simulations
    for (let sim = 0; sim < count; sim++) {
      const lotteryOdds = [32, 16, 8, 4, 2, 1]
      const top6Teams = items.slice(0, 6)
      const result = [...top6Teams]
      
      // Weighted shuffle
      for (let pos = 0; pos < 6; pos++) {
        const remaining = result.slice(pos)
        const totalOdds = remaining.reduce((sum, _, i) => sum + lotteryOdds[pos + i], 0)
        let random = Math.random() * totalOdds
        
        let selected = 0
        for (let i = 0; i < remaining.length; i++) {
          random -= lotteryOdds[pos + i]
          if (random <= 0) {
            selected = i
            break
          }
        }
        
        // Swap the selected team to the current position
        const temp = result[pos]
        result[pos] = result[pos + selected]
        result[pos + selected] = temp
      }
      
      // Record results with beneficiary logic
      result.forEach((team, idx) => {
        const pos = idx + 1
        const prot = team.protection ?? 0
        const ownerExists = !!team.owner
        const ownerIsSelf = ownerExists && team.owner === team.name
        const ownerGets = ownerExists && !ownerIsSelf && (prot === 0 || pos > prot)
        const originalGets = ownerIsSelf || !ownerGets
        
        // Count for the beneficiary
        if (ownerGets) {
          stats[team.owner][idx]++
        } else {
          stats[team.name][idx]++
        }
      })
    }
    
    setSimulationStats(stats)
    setShowStatsModal(true)
  }

  return (
    <div className="draglist-root">
      <div className="draglist-header">
        <h2 className="header">NBAFL Draft Lottery</h2>
        <div className="subheader">Information as of Jan 8, 2025</div>
        <div className="controls-row">
            <button onClick={randomise} className="btn shuffle">Randomise</button>
            <button onClick={() => setItems(normalize(TEAMS))} className="btn">Reset</button>
            <button onClick={simulate} className="btn simulate">Simulate</button>
            <button onClick={() => runMultipleSimulations(50)} className="btn stats">Run 50 Sims</button>
        </div>
      </div>

      {/* Single list: top-6 items get a special class for light-golden background */}
      <div className="draglist">
        {items.map((item, idx) => {
          const pos = idx + 1
          const prot = item.protection ?? 0
          const ownerExists = !!item.owner
          const ownerIsSelf = ownerExists && item.owner === item.name
          const ownerGets = ownerExists && !ownerIsSelf && (prot === 0 || pos > prot)
          const originalGets = ownerIsSelf || !ownerGets
          // Only show probability for top 6 picks
          const isLotteryPick = idx < 6
          const prob = isLotteryPick ? ((odds[idx] / 63) * 100).toFixed(1) : null
          // Calculate cumulative odds for top N
          const cumulativeOdds = isLotteryPick 
            ? odds.slice(0, idx + 1).reduce((a, b) => a + b, 0)
            : null

          return (
            <div key={item.id}>
              <div
                className={`drag-item ${idx < 6 ? 'top-six-item' : ''}`}
                draggable
                onDragStart={(e) => onDragStart(e, idx)}
                onDragOver={onDragOver}
                onDrop={(e) => onDrop(e, idx)}
              >
                <div className="ordinal">
                  <div className="position">{15 - pos}</div>
                </div>
                {isLotteryPick && (
                  <div className="probability-section">
                    <div className="probability">{prob}%</div>
                  </div>
                )}
                <div className="team">
                  {item.owner && !ownerIsSelf ? (
                    <>
                      <div className="owner-main"><em>{item.owner}</em></div>
                      <div className="original"><small>{item.name}</small></div>
                      <div className="protection-label">{prot === 0 ? 'Unprotected' : `Top-${prot} Protected`}</div>
                    </>
                  ) : (
                    <div>{item.name}</div>
                  )}
                </div>

                <div className="assign-wrap" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    className="assign-btn"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (openIdx === idx) {
                        setOpenIdx(null)
                        setOpenMode('main')
                      } else {
                        setOpenIdx(idx)
                        setOpenMode(item.owner ? 'main' : 'owner')
                      }
                    }}
                  >
                    {item.owner ? 'Edit' : 'Assign'}
                  </button>

                  {openIdx === idx && (
                    <div className="assign-menu" onMouseDown={(e) => e.stopPropagation()}>
                      {openMode === 'main' && (
                        <ul>
                          <li onClick={() => setOpenMode('owner')}>Change Owner</li>
                          {item.owner && <li onClick={() => setOpenMode('protect')}>Change Protection</li>}
                        </ul>
                      )}

                      {openMode === 'owner' && (
                        <ul>
                          <li
                            onClick={() => {
                              setItems((prev) => {
                                const copy = [...prev]
                                copy[idx] = { ...copy[idx], owner: null }
                                return copy
                              })
                              setOpenIdx(null)
                              setOpenMode('main')
                            }}
                          >
                            Self
                          </li>
                          {teamNames.filter((t) => t !== item.name).map((t) => (
                            <li
                              key={t}
                              onClick={() => {
                                const ownerValue = t
                                setItems((prev) => {
                                  const copy = [...prev]
                                  copy[idx] = { ...copy[idx], owner: ownerValue, protection: 0 }
                                  return copy
                                })
                                // after choosing an owner (not Self), immediately open Protection menu
                                setOpenMode('protect')
                              }}
                            >
                              {t}
                            </li>
                          ))}
                        </ul>
                      )}

                      {openMode === 'protect' && (
                        <ul>
                          <li
                            onClick={() => {
                              setItems((prev) => {
                                const copy = [...prev]
                                copy[idx] = { ...copy[idx], protection: 0 }
                                return copy
                              })
                              setOpenIdx(null)
                              setOpenMode('main')
                            }}
                          >
                            Unprotected
                          </li>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => (
                            <li
                              key={n}
                              onClick={() => {
                                setItems((prev) => {
                                  const copy = [...prev]
                                  copy[idx] = { ...copy[idx], protection: n }
                                  return copy
                                })
                                setOpenIdx(null)
                                setOpenMode('main')
                              }}
                            >
                              {`Top-${n} Protected`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="handle">☰</div>
                </div>
              </div>

              {/* insert divider after the first 6 items */}
              {idx === 5 && (
                <div className="after-top6">
                  <div className="divider"><span>End of lottery</span></div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {showSimulateModal && (
        <div className="simulate-modal-overlay" onClick={() => setShowSimulateModal(false)}>
          <div className="simulate-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Lottery Results</h3>
              <button className="modal-close" onClick={() => setShowSimulateModal(false)}>×</button>
            </div>
            <div className="modal-content">
              {simulatedResults.map((team, idx) => {
                const pos = idx + 1
                const prot = team.protection ?? 0
                const ownerExists = !!team.owner
                const ownerIsSelf = ownerExists && team.owner === team.name
                const ownerGets = ownerExists && !ownerIsSelf && (prot === 0 || pos > prot)
                const originalGets = ownerIsSelf || !ownerGets
                // Find the original position of this team in the items array to get their odds
                const originalIdx = items.findIndex(t => t.id === team.id)
                const originalOdds = originalIdx < 6 ? ((odds[originalIdx] / 63) * 100).toFixed(1) : null

                return (
                  <div key={team.id} className="result-row">
                    <div className="result-position">{pos}</div>
                    {originalOdds && (
                      <div className="result-odds">{originalOdds}%</div>
                    )}
                    <div className="result-team">
                      {team.owner && !ownerIsSelf ? (
                        <>
                          <div className={`result-owner-main ${ownerGets ? 'beneficiary' : 'non-beneficiary'}`}>
                            <em>{team.owner}</em>
                          </div>
                          <div className={`result-original ${originalGets ? 'beneficiary' : 'non-beneficiary'}`}>
                            <small>{team.name}</small>
                          </div>
                          <div className="result-protection">{prot === 0 ? 'Unprotected' : `Top-${prot} Protected`}</div>
                        </>
                      ) : (
                        <div className="result-owner-main beneficiary">{team.name}</div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setShowSimulateModal(false)}>Close</button>
              <button className="btn simulate" onClick={() => {
                simulate()
              }}>Run Again</button>
            </div>
          </div>
        </div>
      )}

      {showStatsModal && (
        <div className="simulate-modal-overlay" onClick={() => setShowStatsModal(false)}>
          <div className="stats-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Simulation Statistics (50 Runs)</h3>
              <button className="modal-close" onClick={() => setShowStatsModal(false)}>×</button>
            </div>
            <div className="modal-content">
              <div className="stats-header">
                <div className="stats-team">Beneficiary</div>
                <div className="stats-position">1st</div>
                <div className="stats-position">2nd</div>
                <div className="stats-position">3rd</div>
                <div className="stats-position">4th</div>
                <div className="stats-position">5th</div>
                <div className="stats-position">6th</div>
              </div>
              {Object.entries(simulationStats)
                .filter(([_, counts]) => counts.some(count => count > 0)) // Only show teams that got picks
                .sort((a, b) => {
                  const countsA = a[1]
                  const countsB = b[1]
                  
                  // Sort by 1st overall first
                  if (countsB[0] !== countsA[0]) return countsB[0] - countsA[0]
                  
                  // Then by 2nd overall
                  if (countsB[1] !== countsA[1]) return countsB[1] - countsA[1]
                  
                  // Then by 3rd overall
                  if (countsB[2] !== countsA[2]) return countsB[2] - countsA[2]
                  
                  // Then by 4th overall
                  if (countsB[3] !== countsA[3]) return countsB[3] - countsA[3]
                  
                  // Then by 5th overall
                  if (countsB[4] !== countsA[4]) return countsB[4] - countsA[4]
                  
                  // Finally by 6th overall
                  if (countsB[5] !== countsA[5]) return countsB[5] - countsA[5]
                  
                  // If still tied, sort alphabetically
                  return a[0].localeCompare(b[0])
                })
                .map(([teamName, counts]) => (
                <div key={teamName} className="stats-row">
                  <div className="stats-team">{teamName}</div>
                  {counts.map((count, idx) => (
                    <div key={idx} className="stats-position">{count}</div>
                  ))}
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setShowStatsModal(false)}>Close</button>
              <button className="btn stats" onClick={() => runMultipleSimulations(50)}>Run Again</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
